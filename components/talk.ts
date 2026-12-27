import { useEffect, useState, useSyncExternalStore } from 'react';
import { digest, Names, refs, request, unseen } from '../lib/ai';
import { askCloud, hasCloud, refresh, session, watch } from '../lib/cloud';
import { free, type Free } from '../lib/free';
import { claude, isPreview } from '../lib/platform';
import { marked } from '../supabase/functions/ask/rules';
import type { Data, Lang } from '../lib/types';

export interface Msg {
  id: number; q: string; /** Вопрос без имён, как он ушёл в Claude */ sent: string; a: string; state: 'busy' | 'done' | 'stopped' | 'failed'; code?: string; cut?: boolean;
  /** Ответ, который Tiyn посчитал сам, без ИИ */ own?: Free;
  /** Не о деньгах: такой вопрос не списывается */ off?: boolean;
  /** Операции, на которые сослался ИИ */ ops?: string[]; /** Суммы, которые ИИ посчитал сам */ sums?: string[];
}
interface Talk { list: Msg[]; /** Почему помощник недоступен до следующего открытия страницы */ off: string | null; names: Names; /** Вопрос ждёт, пока человек войдёт */ wait: string | null }

/** Разговор живёт в памяти: переживает переход на другой экран, но не закрытие страницы, блокировку и выход из профиля */
let talk: Talk = { list: [], off: null, names: new Names(), wait: null }, ctl: AbortController | null = null, next = 1;
const subs = new Set<() => void>();
const set = (p: Partial<Talk>) => { talk = { ...talk, ...p }; subs.forEach(f => f()); };
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const get = () => talk;
export const useTalk = () => useSyncExternalStore(sub, get, get);
export const useSession = () => useSyncExternalStore(watch, session, () => null);
/** Кто отвечает на сложные вопросы: наш сервер, Claude того, кто открыл страницу внутри Claude, или пока никто. undefined — ещё выясняем */
export type Mind = 'cloud' | 'claude' | null;
export function useMind(): Mind | undefined {
  const [mind, setMind] = useState<Mind | undefined>(isPreview ? undefined : hasCloud ? 'cloud' : null);
  useEffect(() => { if (!isPreview) return; let on = true; claude().then(x => on && setMind(x ? 'claude' : null)); return () => { on = false; }; }, []);
  return mind;
}

export function forget() { ctl?.abort(); ctl = null; if (talk.list.length || talk.wait) set({ list: [], names: new Names(), wait: null }); }
export const stop = () => ctl?.abort();
export const later = () => { if (talk.wait) set({ wait: null }); };
/** После этих ошибок повторять вопрос бессмысленно */
const FOREVER = new Set(['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed']);

/** Сначала пробуем посчитать сами. smart: человек попросил именно ИИ */
export async function ask(q: string, d: Data, now: string, lang: Lang, smart = false) {
  if (ctl) return;
  const own = smart ? null : free(q, d.ops, now), id = next++;
  if (own) return set({ list: [...talk.list, { id, q, sent: '', a: own.text, state: 'done', own }] });
  if (!isPreview && hasCloud && !session()) return set({ wait: q });
  const me = (ctl = new AbortController()), names = talk.names, past = talk.list.filter(x => x.a && !x.own && !x.off && x.state !== 'failed').map(x => ({ sent: x.sent, a: x.a }));
  const order: string[] = [], data = digest(d.ops, d.profile, now, names, order), sent = names.hide(q);
  const put = (p: Partial<Msg>) => { if (ctl === me) set({ list: talk.list.map(x => (x.id === id ? { ...x, ...p } : x)) }); };
  const end = (text: string, off: boolean, cut: boolean) => { const r = refs(text); put({ a: r.text, state: 'done', cut, off, ops: off ? [] : r.nums.flatMap(n => order[n - 1] ?? []), sums: off ? [] : unseen(r.text, data) }); };
  set({ wait: null, list: [...talk.list, { id, q, sent, a: '', state: 'busy' }] });
  try {
    if (!isPreview) {
      if (!hasCloud) throw { code: 'none' };
      const r = await askCloud({ q: sent, data, past: past.slice(-4), lang }, { signal: me.signal, onText: x => put({ a: refs(x).text }) });
      end(r.text, r.off, r.cut);
    } else {
      const go = await claude();
      if (!go) throw { code: 'not_declared' };
      const r = await go(request(sent, past, data, lang), { cache: false, signal: me.signal, onText: x => put({ a: refs(marked(x.text).text).text }) }), m = marked(r.text);
      end(m.text, m.off, r.truncated);
    }
  } catch (e) {
    const { code = 'upstream_error', text = '', reason } = (e ?? {}) as { code?: string; text?: string; reason?: string }, a = refs(marked(text).text).text;
    // Вход устарел: вопрос не теряем, просим войти ещё раз
    if (code === 'login' && ctl === me) set({ wait: q, list: talk.list.filter(x => x.id !== id) });
    else put(code === 'cancelled' ? { a, state: 'stopped' } : { a, state: 'failed', code: reason ?? code });
    // Успел ли сервер списать остановленный вопрос, знает только он
    if (code === 'cancelled' && !isPreview) setTimeout(() => refresh().catch(() => {}), 900);
    if (ctl === me && isPreview && FOREVER.has(code)) set({ off: code });
  } finally { if (ctl === me) ctl = null; }
}
export function retry(id: number, d: Data, now: string, lang: Lang) {
  const m = talk.list.find(x => x.id === id);
  if (!m || ctl) return;
  set({ list: talk.list.filter(x => x.id !== id) });
  ask(m.q, d, now, lang, true);
}
