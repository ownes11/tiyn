'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { blankProfile, type Data, type Lang, type Op, type Profile } from '../lib/types';
import { LocalRepo, savedLang, session, type Repo } from '../lib/storage';
import { today } from '../lib/dates';
import { setLang, t } from '../lib/i18n';

interface Toast { text: string; undo?: () => void; label?: string }
interface Store {
  ready: boolean;
  data: Data | null;
  now: string;
  toast: Toast | null;
  lang: Lang;
  pickLang(l: Lang): void;
  say(text: string, undo?: () => void, label?: string): void;
  login(name: string, phone: string): Promise<void>;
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
  const repo = useRef<Repo | null>(null);
  const latest = useRef<Data | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  setLang(lang);

  const say = useCallback((text: string, undo?: () => void, label?: string) => {
    clearTimeout(timer.current);
    setToast({ text, undo, label: label ?? t('Вернуть') });
    timer.current = setTimeout(() => setToast(null), undo ? 6000 : 3000);
  }, []);
  const guard = (p: Promise<void> | undefined) => p?.catch(() => say(t('Не удалось сохранить на устройстве. После закрытия страницы изменения пропадут.')));
  const show = (d: Data | null) => { latest.current = d; setData(d); };

  useEffect(() => {
    const tick = () => setNow(today());
    tick();
    const l = savedLang.get();
    setLang(l); setLangState(l); document.documentElement.lang = l;
    document.addEventListener('visibilitychange', tick);
    const timer = setInterval(tick, 60_000);
    (async () => {
      const phone = session.get();
      if (phone) {
        const r = new LocalRepo(phone);
        try { const d = await r.load(); if (d) { repo.current = r; show(d); } } catch { /* начнём со входа */ }
      }
      setReady(true);
    })();
    return () => { document.removeEventListener('visibilitychange', tick); clearInterval(timer); };
  }, []);

  const store: Store = {
    ready, data, now, toast, lang, say,
    pickLang(l) { savedLang.set(l); document.documentElement.lang = l; setToast(null); setLangState(l); },
    async login(name, phone) {
      const r = new LocalRepo(phone);
      let old: Data | null = null;
      try { old = await r.load(); } catch { /* новый профиль */ }
      const d: Data = old ? { ...old, profile: { ...old.profile, name } } : { ops: [], profile: blankProfile(name, phone) };
      repo.current = r;
      session.set(phone);
      show(d);
      guard(r.saveProfile(d.profile));
    },
    logout() { session.set(null); repo.current = null; show(null); },
    setProfile(p) {
      const d = latest.current;
      if (!d) return;
      const profile = { ...d.profile, ...p };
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
      try { await repo.current?.clear(); } catch { say(t('Не удалось удалить данные. Попробуйте ещё раз.')); return; }
      session.set(null); repo.current = null; show(null);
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
