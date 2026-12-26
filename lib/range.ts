import type { Op } from './types.ts';
import { byCat } from './stats.ts';

/*
 * Горная панорама трат. По горизонтали идут дни, каждая гряда — одна категория, вершина стоит ровно над своим днём.
 * Чем больше потратили, тем выше гора. Высота берётся как корень из суммы: иначе за одной крупной тратой не было бы видно обычных.
 */
export interface Bucket { key: string; label: string; name: string; total: number; cats: [string, number][] }
export interface Peak { i: number; x: number; h: number; half: number; snow: boolean }
export interface Ridge { id: string; base: number; line: string; body: string; peaks: Peak[]; at: number[] }
export interface Land { ridges: Ridge[]; crest: number[]; xs: number[] }

/** Делит траты на отрезки: дни или месяцы. Ключ отрезка — начало даты */
export function buckets(list: Op[], keys: { key: string; label: string; name: string }[]): Bucket[] {
  return keys.map(k => { const mine = list.filter(o => o.kind === 'out' && o.date.startsWith(k.key)), cats = byCat(mine); return { ...k, total: cats.reduce((s, c) => s + c[1], 0), cats }; });
}

/** Повторяемый шум: склоны неровные, но при каждой отрисовке одни и те же */
const rnd = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const rough = (x: number, seed: number, step: number) => { const a = Math.floor(x / step), f = x / step - a; return rnd(a + seed * 57) * (1 - f) + rnd(a + 1 + seed * 57) * f; };
const POW = 1.32, r1 = (n: number) => Math.round(n * 10) / 10;
/** Склон: на вершине 1, у подножия 0 */
const slope = (t: number) => (t >= 1 ? 0 : (1 - t) ** POW);

export const MAX = 5;
/** Сначала самые крупные категории: они стоят дальше всех и выше поднимаются, остальные собраны в ближнюю гряду */
export function layout(b: Bucket[], w: number, h: number): Land {
  const all = new Map<string, number>();
  for (const x of b) for (const [c, v] of x.cats) all.set(c, (all.get(c) ?? 0) + v);
  const ids = [...all].sort((a, c) => c[1] - a[1]).map(x => x[0]), own = ids.length > MAX + 1 ? ids.slice(0, MAX) : ids, groups: [string, Set<string>][] = own.map(id => [id, new Set([id])]);
  if (own.length < ids.length) groups.push(['others', new Set(ids.slice(MAX))]);
  const rows = groups.map(([, set]) => b.map(x => x.cats.reduce((s, [c, v]) => s + (set.has(c) ? v : 0), 0)));
  const max = Math.max(1, ...rows.flat()), pad = Math.max(22, w * 0.045), xs = b.map((_, i) => r1(b.length < 2 ? w / 2 : pad + (i * (w - 2 * pad)) / (b.length - 1)));
  const top = h * 0.59, first = h * 0.7, gap = groups.length > 1 ? (h * 0.24) / (groups.length - 1) : 0, crest = xs.map(() => h);
  const ridges = groups.map(([id], r): Ridge => {
    const base = first + gap * r, at = rows[r].map(v => (v ? 9 + Math.sqrt(v / max) * (top - 9) : 0));
    const peaks = at.map((p, i): Peak => ({ i, x: xs[i], h: p, half: 13 + p * (w > 700 ? 0.95 : 0.5), snow: p > top * 0.6 })).filter(p => p.h);
    const height = (x: number) => {
      const y = peaks.reduce((m, p) => Math.max(m, p.h * slope(Math.abs(x - p.x) / p.half)), 0);
      const near = peaks.reduce((m, p) => Math.min(m, Math.abs(x - p.x)), 99);
      // Неровности только вычитают и пропадают у самой вершины, поэтому высота горы остаётся точной
      return Math.max(5 + rough(x, r + 3, 46) * 9, y - Math.min(9, y * 0.13) * rough(x, r + 1, 7) * Math.min(1, near / 7));
    };
    const pts = new Set<number>(xs); for (let x = 0; x <= w; x += 4) pts.add(x); pts.add(w);
    const line = [...pts].sort((a, c) => a - c).map((x, i) => { const y = r1(base - height(x)); return (i ? 'L' : 'M') + r1(x) + ' ' + y; }).join('');
    xs.forEach((x, i) => { crest[i] = Math.min(crest[i], base - height(x)); });
    return { id, base, line, body: `${line}L${w} ${h}L0 ${h}Z`, at, peaks: peaks.filter(p => p.h > 20 && !peaks.some(q => q !== p && q.h * slope(Math.abs(q.x - p.x) / q.half) > p.h)) };
  });
  return { ridges, crest, xs };
}

/** Грани горы: левый и правый склон, разделённые ломаной от вершины вниз, и снежная шапка */
export function faces(p: Peak, base: number) {
  const y = base - p.h, n = 6, seed = p.i * 13 + Math.round(p.h);
  const spine = Array.from({ length: n + 1 }, (_, k) => [p.x + (k ? (k % 2 ? 1 : -1) * p.half * (0.05 + 0.13 * rnd(seed + k)) * (0.4 + k / n) : 0), y + (p.h * k) / n]);
  const side = (d: 1 | -1) => Array.from({ length: 13 }, (_, k) => [p.x + (d * p.half * k) / 12, base - p.h * slope(k / 12)]);
  const path = (a: number[][]) => a.map(([x, v], i) => (i ? 'L' : 'M') + r1(x) + ' ' + r1(v)).join('') + 'Z', back = [...spine].reverse();
  // На глубине q от вершины склон отходит вбок на 1-(1-q)^(1/POW)
  const edge = (q: number, d: 1 | -1) => [p.x + d * p.half * (1 - (1 - q) ** (1 / POW)), y + p.h * q];
  const l = edge(0.3 + 0.08 * rnd(seed), -1), r = edge(0.27 + 0.08 * rnd(seed + 9), 1), teeth = Array.from({ length: 4 }, (_, k) => { const f = (k + 1) / 5; return [r[0] + (l[0] - r[0]) * f, r[1] + (l[1] - r[1]) * f + p.h * (k % 2 ? 0.08 : -0.07)]; });
  return { left: path([...side(-1), ...back]), right: path([...side(1), ...back]), snow: path([[p.x, y], edge(0.12, 1), r, ...teeth, l, edge(0.14, -1)]) };
}
