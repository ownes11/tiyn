import type { Op } from './types.ts';
import { daysBetween } from './dates.ts';

/*
 * Звёздное небо операций. По горизонтали дата, по вертикали сумма: чем дороже покупка, тем выше и крупнее звезда.
 * Шкала сумм логарифмическая, иначе всё, кроме одной-двух крупных трат, лежало бы у горизонта.
 */
export interface Star { id: string; x: number; y: number; r: number; cat: string; date: string }
export interface Sky { stars: Star[]; marks: { y: number; v: number }[]; at: (x: number) => number; pos: (day: number) => number; days: number }
const MANY = 900;
const hash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 1000) / 1000; };
const r1 = (n: number) => Math.round(n * 10) / 10;

export function sky(ops: Op[], from: string, to: string, w: number, h: number): Sky {
  const days = Math.max(1, daysBetween(from, to) + 1), pad = Math.max(20, w * 0.04), step = (w - 2 * pad) / days, pos = (d: number) => pad + (d + 0.5) * step;
  // На очень длинной истории рисуем самые крупные: мелкие всё равно слились бы
  const list = ops.length > MANY ? [...ops].sort((a, b) => b.amount - a.amount).slice(0, MANY) : ops;
  const hi = Math.max(10000, ...list.map(o => o.amount)), lo = Math.max(100, Math.min(1000, ...list.map(o => o.amount))), a = Math.log(lo), k = Math.log(hi * 1.15) - a, top = 20, bottom = h - 38;
  const y = (v: number) => bottom - ((Math.log(Math.max(lo, v)) - a) / k) * (bottom - top);
  return {
    days, pos, at: x => Math.min(days - 1, Math.max(0, Math.floor((x - pad) / step))),
    // Звёзды одного дня чуть расходятся в стороны, но не дальше своего дня
    stars: list.map(o => ({ id: o.id, date: o.date, cat: o.cat, x: r1(pos(daysBetween(from, o.date)) + (hash(o.id) - 0.5) * Math.min(26, step * 0.76)), y: r1(y(o.amount)), r: r1(2 + 6.5 * Math.sqrt(o.amount / hi)) })).sort((p, q) => q.r - p.r),
    marks: [1000, 10000, 100000, 1000000].filter(v => v > lo * 1.5 && v < hi).map(v => ({ v, y: r1(y(v)) })),
  };
}
/** Четырёхконечная звезда для крупных сумм */
export const spark = (x: number, y: number, r: number) => { const q = r * 0.2; return `M${x} ${r1(y - r)}Q${r1(x + q)} ${r1(y - q)} ${r1(x + r)} ${y}Q${r1(x + q)} ${r1(y + q)} ${x} ${r1(y + r)}Q${r1(x - q)} ${r1(y + q)} ${r1(x - r)} ${y}Q${r1(x - q)} ${r1(y - q)} ${x} ${r1(y - r)}Z`; };
/** Силуэт гор у горизонта: ломаная линия с постоянным рисунком, k сдвигает второй хребет */
export function hills(w: number, base: number, tall: number, k: number): string {
  const n = Math.max(7, Math.round(w / 58)), at = (i: number) => (i % 2 ? 0.35 + 0.65 * hash('пик' + (i + k)) : 0.12 * hash('дол' + (i + k)));
  let d = `M0 ${base + 60}L0 ${r1(base - tall * at(0))}`;
  for (let i = 1; i <= n; i++) { const x = (w * i) / n, p = (w * (i - 1)) / n, y0 = base - tall * at(i - 1), y1 = base - tall * at(i), m = p + (x - p) * 0.55; d += `L${r1(m)} ${r1(y0 + (y1 - y0) * 0.42)}L${r1(x)} ${r1(y1)}`; }
  return d + `L${w} ${base + 60}Z`;
}
