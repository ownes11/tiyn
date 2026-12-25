import { useEffect, useState, useSyncExternalStore } from 'react';
import { digest, Names, request } from '../lib/ai';
import { claude, type Ask } from '../lib/platform';
import type { Data, Lang } from '../lib/types';

export interface Msg { id: number; q: string; /** Вопрос без имён, как он ушёл в Claude */ sent: string; a: string; state: 'busy' | 'done' | 'stopped' | 'failed'; code?: string; cut?: boolean }
interface Talk { list: Msg[]; /** Почему помощник недоступен до следующего открытия страницы */ off: string | null; names: Names }

/** Разговор живёт в памяти: переживает переход на другой экран, но не закрытие страницы, блокировку и выход из профиля */
let talk: Talk = { list: [], off: null, names: new Names() }, ctl: AbortController | null = null, next = 1;
const subs = new Set<() => void>();
const set = (p: Partial<Talk>) => { talk = { ...talk, ...p }; subs.forEach(f => f()); };
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const get = () => talk;
export const useTalk = () => useSyncExternalStore(sub, get, get);
/** undefined — ещё выясняем, null — здесь Claude недоступен */
export function useClaude() {
  const [can, setCan] = useState<Ask | null | undefined>(undefined);
  useEffect(() => { let on = true; claude().then(x => on && setCan(() => x)); return () => { on = false; }; }, []);
  return can;
}

export function forget() { ctl?.abort(); ctl = null; if (talk.list.length) set({ list: [], names: new Names() }); }
export const stop = () => ctl?.abort();
/** После этих ошибок повторять вопрос бессмысленно */
const FOREVER = new Set(['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed']);

export async function ask(q: string, d: Data, now: string, lang: Lang) {
  if (ctl) return;
  const me = (ctl = new AbortController()), id = next++, names = talk.names, past = talk.list.filter(x => x.a && x.state !== 'failed');
  const data = digest(d.ops, d.profile, now, names), sent = names.hide(q);
  const put = (p: Partial<Msg>) => { if (ctl === me) set({ list: talk.list.map(x => (x.id === id ? { ...x, ...p } : x)) }); };
  set({ list: [...talk.list, { id, q, sent, a: '', state: 'busy' }] });
  try {
    const go = await claude();
    if (!go) throw { code: 'not_declared' };
    const r = await go(request(sent, past, data, lang), { cache: false, signal: me.signal, onText: x => put({ a: x.text }) });
    put({ a: r.text, state: 'done', cut: r.truncated });
  } catch (e) {
    const { code = 'upstream_error', text = '', reason } = (e ?? {}) as { code?: string; text?: string; reason?: string };
    put(code === 'cancelled' ? { a: text, state: 'stopped' } : { a: text, state: 'failed', code: reason ?? code });
    if (ctl === me && FOREVER.has(code)) set({ off: code });
  } finally { if (ctl === me) ctl = null; }
}
export function retry(id: number, d: Data, now: string, lang: Lang) {
  const m = talk.list.find(x => x.id === id);
  if (!m || ctl) return;
  set({ list: talk.list.filter(x => x.id !== id) });
  ask(m.q, d, now, lang);
}
