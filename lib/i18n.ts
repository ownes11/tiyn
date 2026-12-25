import { KK } from './kk.ts';
import type { Lang } from './types.ts';

let lang: Lang = 'ru';
export const setLang = (l: Lang) => { lang = l; };
export const getLang = () => lang;
/** Ключ перевода — сам русский текст. {0}, {1} заменяются значениями. */
export function t(s: string, ...a: (string | number)[]): string {
  const r = lang === 'kk' ? KK[s] ?? s : s;
  return a.length ? r.replace(/\{(\d)\}/g, (_, i) => String(a[+i])) : r;
}
