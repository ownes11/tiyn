/*
 * Связь с сервером ИИ-помощника (supabase/functions/ask). Оба значения ниже не секретные, их видит каждый посетитель сайта.
 * Ключ Claude сюда писать нельзя: он хранится только в секретах Supabase.
 */
const ASK_URL = process.env.NEXT_PUBLIC_ASK_URL || '';
const GOOGLE_ID = process.env.NEXT_PUBLIC_GOOGLE_ID || '';
/** Сервер настроен: можно входить и спрашивать ИИ */
export const hasCloud = !!(ASK_URL && GOOGLE_ID);

export interface Quota { left: number; limit: number; /** Понедельник, когда вопросы появятся снова */ next: string }
export interface Session extends Quota { token: string }
export interface Reply { text: string; off: boolean; cut: boolean }

const KEY = 'tiyn-ask';
let me: Session | null | undefined;
const subs = new Set<() => void>();
export const watch = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function session(): Session | null {
  if (me !== undefined) return me;
  try { me = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { me = null; }
  return me ?? null;
}
function save(s: Session | null) {
  me = s;
  try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* без хранилища вход живёт до закрытия страницы */ }
  subs.forEach(f => f());
}
export const leave = () => { if (session()) save(null); };
const quota = (x: Partial<Quota>) => { const s = session(); if (s && typeof x.left === 'number' && x.next) save({ ...s, left: x.left, limit: x.limit ?? s.limit, next: x.next }); };
/** Наступил понедельник: счётчик на экране обновляем сразу, точное число всё равно знает сервер */
export const leftNow = (s: Quota, now: string) => (now >= s.next ? s.limit : s.left);

const post = async (body: object, signal?: AbortSignal) => {
  const s = session();
  try { return await fetch(ASK_URL, { method: 'POST', signal, headers: { 'content-type': 'application/json', ...(s ? { authorization: 'Bearer ' + s.token } : {}) }, body: JSON.stringify(body) }); }
  catch (e) { throw { code: signal?.aborted ? 'cancelled' : 'network', cause: e }; }
};
const code = async (r: Response) => { const x = await r.json().catch(() => ({})); quota(x); if (x.error === 'login') save(null); return { code: (x.error as string) ?? 'server' }; };

export async function enter(credential: string, nonce: string) {
  const r = await post({ act: 'login', credential, nonce });
  if (!r.ok) throw await code(r);
  save(await r.json());
}
export async function refresh() { const r = await post({ act: 'left' }); if (r.ok) quota(await r.json()); else await code(r); }

/** Ответ приходит по строкам: сначала растущий текст, в конце итог и остаток вопросов */
export async function askCloud(x: { q: string; data: string; past: { sent: string; a: string }[]; lang: string }, o: { signal: AbortSignal; onText(text: string): void }): Promise<Reply> {
  const r = await post({ act: 'ask', ...x }, o.signal);
  if (!r.ok || !r.body) throw await code(r);
  const read = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '', text = '';
  try {
    for (;;) {
      const { done, value } = await read.read();
      if (done) break;
      buf += value;
      const lines = buf.split('\n'); buf = lines.pop()!;
      for (const l of lines) {
        const e = JSON.parse(l); quota(e);
        if (e.error) throw { code: e.error, text };
        if (e.text) o.onText((text = e.text));
        if (e.done) return { text, off: !!e.off, cut: !!e.cut };
      }
    }
  } catch (e) { throw o.signal.aborted ? { code: 'cancelled', text } : (e as { code?: string })?.code ? e : { code: 'network', text }; }
  throw { code: 'network', text };
}

interface Gsi { initialize(o: object): void; renderButton(el: HTMLElement, o: object): void }
let script: Promise<void> | null = null;
/** Скрипт Google загружаем один раз и только когда человек решил войти */
const google = () => (script ??= new Promise<void>((ok, no) => {
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = () => ok(); s.onerror = () => { script = null; s.remove(); no({ code: 'network' }); };
  document.head.append(s);
}));
/** Кнопка Google. Пока скрипт грузился, панель могли закрыть и открыть заново: тогда рисует только последняя, on() это проверяет. */
export async function googleButton(el: HTMLElement, lang: string, dark: boolean, on: () => boolean, done: (e: { code: string } | null) => void) {
  await google();
  const w = window as unknown as { google?: { accounts?: { id?: Gsi } } };
  if (!on()) return;
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const id = w.google!.accounts!.id!;
  id.initialize({ client_id: GOOGLE_ID, nonce, ux_mode: 'popup', auto_select: false, callback: (r: { credential: string }) => { enter(r.credential, nonce).then(() => done(null), e => done({ code: e?.code ?? 'server' })); } });
  el.replaceChildren();
  id.renderButton(el, { type: 'standard', theme: dark ? 'filled_black' : 'outline', size: 'large', shape: 'pill', text: 'continue_with', locale: lang, width: Math.min(340, el.clientWidth || 300) });
}
