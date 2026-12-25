'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Data, Op, Profile } from '../lib/types';
import { LocalRepo, session, type Repo } from '../lib/storage';
import { today } from '../lib/dates';

interface Toast { text: string; undo?: () => void; label?: string }
interface Store {
  ready: boolean;
  data: Data | null;
  now: string;
  toast: Toast | null;
  say(text: string, undo?: () => void, label?: string): void;
  login(name: string, phone: string): Promise<void>;
  logout(): void;
  setProfile(p: Partial<Profile>): void;
  putOps(ops: Op[]): void;
  deleteOps(ids: string[]): void;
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
  const repo = useRef<Repo | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const say = useCallback((text: string, undo?: () => void, label = 'Вернуть') => {
    clearTimeout(timer.current);
    setToast({ text, undo, label });
    timer.current = setTimeout(() => setToast(null), undo ? 6000 : 3000);
  }, []);
  const guard = (p: Promise<void> | undefined) => p?.catch(() => say('Не удалось сохранить на устройстве. После закрытия страницы изменения пропадут.'));

  useEffect(() => {
    const tick = () => setNow(today());
    tick();
    document.addEventListener('visibilitychange', tick);
    const t = setInterval(tick, 60_000);
    (async () => {
      const phone = session.get();
      if (phone) {
        const r = new LocalRepo(phone);
        try { const d = await r.load(); if (d) { repo.current = r; setData(d); } } catch { /* начнём со входа */ }
      }
      setReady(true);
    })();
    return () => { document.removeEventListener('visibilitychange', tick); clearInterval(t); };
  }, []);

  const store: Store = {
    ready, data, now, toast, say,
    async login(name, phone) {
      const r = new LocalRepo(phone);
      let old: Data | null = null;
      try { old = await r.load(); } catch { /* новый профиль */ }
      const d: Data = old
        ? { ...old, profile: { ...old.profile, name } }
        : { ops: [], profile: { name, phone, agreed: false, hideSums: false, limits: { total: 0, cats: {} }, rules: {} } };
      repo.current = r;
      session.set(phone);
      setData(d);
      guard(r.saveProfile(d.profile));
    },
    logout() { session.set(null); repo.current = null; setData(null); },
    setProfile(p) {
      if (!data) return;
      const profile = { ...data.profile, ...p };
      setData(d => d && { ...d, profile });
      guard(repo.current?.saveProfile(profile));
    },
    putOps(ops) {
      setData(d => {
        if (!d) return d;
        const m = new Map(d.ops.map(o => [o.id, o]));
        for (const o of ops) m.set(o.id, o);
        return { ...d, ops: [...m.values()] };
      });
      guard(repo.current?.putOps(ops));
    },
    deleteOps(ids) {
      const gone = new Set(ids);
      setData(d => d && { ...d, ops: d.ops.filter(o => !gone.has(o.id)) });
      guard(repo.current?.deleteOps(ids));
    },
    async wipe() {
      try { await repo.current?.clear(); } catch { say('Не удалось удалить данные. Попробуйте ещё раз.'); return; }
      session.set(null); repo.current = null; setData(null);
    },
  };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

/** Незаконченный ввод переживает перезагрузку страницы */
export function useDraft<T>(key: string, init: T): [T, (v: T) => void, () => void] {
  const k = 'tiyn:draft:' + key;
  const [v, set] = useState<T>(() => {
    try { const s = sessionStorage.getItem(k); return s ? (JSON.parse(s) as T) : init; } catch { return init; }
  });
  return [
    v,
    x => { set(x); try { sessionStorage.setItem(k, JSON.stringify(x)); } catch { /* не критично */ } },
    () => { set(init); try { sessionStorage.removeItem(k); } catch { /* не критично */ } },
  ];
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
