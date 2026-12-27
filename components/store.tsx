'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { blankProfile, type Data, type Lang, type Op, type Profile, type Theme } from '../lib/types';
import { known, LocalRepo, savedLang, savedTheme, session, tries } from '../lib/storage';
import { today } from '../lib/dates';
import { setLang, t } from '../lib/i18n';
import { applyTheme } from '../lib/theme';
import { recognize, strangers } from '../lib/firms';
import { loadRegister } from '../lib/register';
import { leave } from '../lib/cloud';
import { forget } from './talk';

interface Toast { text: string; undo?: () => void; label?: string }
interface Store {
  ready: boolean;
  data: Data | null;
  now: string;
  toast: Toast | null;
  lang: Lang;
  pickLang(l: Lang): void;
  theme: Theme;
  pickTheme(t: Theme): void;
  /** Профиль закрыт кодом: данные не прочитаны, пока код не введён */
  locked: { phone: string; name: string } | null;
  hasPin: boolean;
  /** Секунды ожидания после ошибок, 0 — просто неверный код, null — код подошёл */
  unlock(pin: string): Promise<number | null>;
  setPin(pin: string | null): Promise<void>;
  lock(): void;
  say(text: string, undo?: () => void, label?: string): void;
  /** Новый профиль на этом устройстве */
  create(name: string, phone: string): Promise<void>;
  /** Профиль, который здесь уже есть */
  enter(phone: string): Promise<void>;
  /** Заменяет данные профиля целиком: из резервной копии. Возвращает отмену. */
  restore(d: Data): () => void;
  logout(): void;
  setProfile(p: Partial<Profile>): void;
  putOps(ops: Op[]): void;
  deleteOps(ids: string[]): void;
  /** Удаление человеком: операции из выписок запоминаем, чтобы повторная загрузка их не вернула. Возвращает отмену. */
  trash(ops: Op[]): () => void;
  wipe(): Promise<void>;
}
const Ctx = createContext<Store>(null!);
export const useStore = () => useContext(Ctx);
/** Для экранов, которые открываются только после входа */
export const useData = () => useContext(Ctx).data!;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [now, setNow] = useState('2026-01-01');
  const [toast, setToast] = useState<Toast | null>(null);
  const [lang, setLangState] = useState<Lang>('ru');
  const [theme, setTheme] = useState<Theme>('auto');
  const [locked, setLocked] = useState<{ phone: string; name: string } | null>(null);
  const [hasPin, setHasPin] = useState(false);
  const repo = useRef<LocalRepo | null>(null);
  const away = useRef(0);
  const latest = useRef<Data | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  setLang(lang);

  const say = useCallback((text: string, undo?: () => void, label?: string) => {
    clearTimeout(timer.current);
    setToast({ text, undo, label: label ?? t('Вернуть') });
    timer.current = setTimeout(() => setToast(null), undo ? 6000 : 3000);
  }, []);
  const guard = (p: Promise<void> | undefined) => p?.catch(() => say(t('Не удалось сохранить на устройстве. После закрытия страницы изменения пропадут.')));
  const show = (d: Data | null) => { if (!d) forget(); latest.current = d; setData(d); };
  const nameOf = (phone: string) => known.list().find(k => k.phone === phone)?.name ?? '';
  const enter = async (phone: string) => {
    const r = new LocalRepo(phone);
    if (r.locked) { repo.current = r; session.set(phone); setHasPin(true); setLocked({ phone, name: nameOf(phone) }); return; }
    const d = await r.load();
    if (d) { repo.current = r; session.set(phone); known.name(phone, d.profile.name); setHasPin(false); show(d); }
  };

  useEffect(() => {
    const tick = () => {
      setNow(today());
      // Отсчёт идёт с момента, когда страницу свернули. Через пять минут снова просим код
      if (document.hidden) away.current ||= Date.now();
      if (away.current && Date.now() - away.current > 5 * 60_000 && latest.current && repo.current?.locked) lock();
      if (!document.hidden) away.current = 0;
    };
    tick();
    const look = savedTheme.get();
    setTheme(look); applyTheme(look);
    const l = savedLang.get();
    setLang(l); setLangState(l); document.documentElement.lang = l;
    document.addEventListener('visibilitychange', tick);
    const timer = setInterval(tick, 60_000);
    (async () => {
      const phone = session.get();
      if (phone) try { await enter(phone); } catch { /* начнём со входа */ }
      setReady(true);
    })();
    return () => { document.removeEventListener('visibilitychange', tick); clearInterval(timer); };
  }, []);

  // Незнакомые ТОО ищем в реестре компаний. Он лежит рядом с приложением, названия никуда не отправляются.
  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (!data) return;
    const list = strangers(data.ops, data.profile.rules).filter(o => !asked.current.has(o.raw!));
    if (!list.length) return;
    for (const o of list) asked.current.add(o.raw!);
    loadRegister().then(reg => { const d = latest.current; if (d) store.putOps(recognize(d.ops, d.profile.rules, reg)); })
      .catch(() => { for (const o of list) asked.current.delete(o.raw!); });
  }, [data]);

  function lock() {
    const phone = latest.current?.profile.phone;
    if (!phone || !repo.current?.locked) return;
    repo.current = new LocalRepo(phone);
    setLocked({ phone, name: latest.current!.profile.name }); setToast(null); show(null);
  }

  const store: Store = {
    ready, data, now, toast, lang, say,
    pickLang(l) { savedLang.set(l); document.documentElement.lang = l; setToast(null); setLangState(l); },
    theme, locked, hasPin,
    pickTheme(x) { savedTheme.set(x); applyTheme(x); setTheme(x); },
    async create(name, phone) {
      const r = new LocalRepo(phone), d: Data = { ops: [], profile: blankProfile(name, phone) };
      repo.current = r;
      session.set(phone); known.name(phone, name); setHasPin(false);
      show(d);
      guard(r.save(d));
    },
    enter,
    async unlock(pin) {
      const r = repo.current!, phone = locked!.phone, wait = Math.ceil((tries.get(phone).until - Date.now()) / 1000);
      if (wait > 0) return wait;
      if (!(await r.unlock(pin))) return Math.ceil(Math.max(0, tries.fail(phone).until - Date.now()) / 1000);
      tries.clear(phone);
      const d = await r.load();
      if (d) known.name(phone, d.profile.name);
      away.current = 0;
      setLocked(null); show(d);
      return null;
    },
    async setPin(pin) { await repo.current?.setPin(pin); setHasPin(!!pin); },
    lock,
    restore(d) {
      const was = latest.current!, put = (x: Data) => { show(x); guard(repo.current?.save(x)); };
      put({ ops: d.ops, profile: { ...d.profile, name: d.profile.name || was.profile.name, phone: was.profile.phone, agreed: true } });
      return () => put(was);
    },
    logout() { leave(); session.set(null); repo.current = null; setLocked(null); setHasPin(false); show(null); },
    setProfile(p) {
      const d = latest.current;
      if (!d) return;
      const profile = { ...d.profile, ...p };
      if (p.name) known.name(profile.phone, p.name);
      show({ ...d, profile });
      guard(repo.current?.saveProfile(profile));
    },
    putOps(ops) {
      const d = latest.current;
      if (!d || !ops.length) return;
      const m = new Map(d.ops.map(o => [o.id, o]));
      for (const o of ops) m.set(o.id, o);
      show({ ...d, ops: [...m.values()] });
      guard(repo.current?.putOps(ops));
    },
    deleteOps(ids) {
      const d = latest.current;
      if (!d || !ids.length) return;
      const gone = new Set(ids);
      show({ ...d, ops: d.ops.filter(o => !gone.has(o.id)) });
      guard(repo.current?.deleteOps(ids));
    },
    trash(ops) {
      const before = latest.current!.profile.removed;
      store.deleteOps(ops.map(o => o.id));
      if (ops.some(o => o.stmt)) store.setProfile({ removed: [...before, ...ops.filter(o => o.stmt).map(o => o.id)] });
      return () => { store.putOps(ops); store.setProfile({ removed: before }); };
    },
    async wipe() {
      leave();
      try { await repo.current?.clear(); } catch { say(t('Не удалось удалить данные. Попробуйте ещё раз.')); return; }
      session.set(null); repo.current = null; setLocked(null); setHasPin(false); show(null);
    },
  };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

/** Незаконченный ввод переживает перезагрузку страницы */
export function useDraft<T>(key: string, init: T): [T, (v: T) => void, () => void] {
  const k = 'tiyn:draft:' + key;
  const [v, set] = useState<T>(() => {
    try { const s = sessionStorage.getItem(k); if (!s) return init; const v = JSON.parse(s) as T; return typeof init === 'object' ? { ...init, ...v } : v; } catch { return init; }
  });
  return [
    v,
    x => { set(x); try { sessionStorage.setItem(k, JSON.stringify(x)); } catch { /* не критично */ } },
    () => { set(init); try { sessionStorage.removeItem(k); } catch { /* не критично */ } },
  ];
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
