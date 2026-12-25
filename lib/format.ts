import { getLang, t } from './i18n.ts';

export const num = (n: number) =>
  Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
/** Копейки показываем только у мелких сумм: «0,82 ₸» */
export const tenge = (n: number) => {
  const a = Math.abs(n);
  return (n < 0 ? '−' : '') + (a < 100 && Math.round(a * 100) % 100 ? a.toFixed(2).replace('.', ',') : num(a)) + '\u00a0₸';
};

/** В казахском после числа всегда единственное число */
export function plural(n: number, one: string, few: string, many: string) {
  if (getLang() === 'kk') return t(one);
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b === 1) return one;
  if (b > 1 && b < 5) return few;
  return many;
}
