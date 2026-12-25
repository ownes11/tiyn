import type { Op, Limits, Source } from './types.ts';
import { addDays, addMonths, daysIn, monthOf } from './dates.ts';
import { ruleKey } from './categories.ts';

export const counted = (ops: Op[]) => ops.filter(o => !o.excluded);
export const between = (ops: Op[], from: string, to: string) => ops.filter(o => o.date >= from && o.date <= to);
export const sum = (ops: Op[], kind: 'out' | 'in' = 'out') => ops.reduce((s, o) => s + (o.kind === kind ? o.amount : 0), 0);
export const inMonth = (ops: Op[], m: string) => ops.filter(o => monthOf(o.date) === m);

export function byKey<K extends string>(ops: Op[], key: (o: Op) => K) {
  const r = {} as Record<K, number>;
  for (const o of ops) if (o.kind === 'out') r[key(o)] = (r[key(o)] ?? 0) + o.amount;
  return r;
}
export const bySource = (ops: Op[]): Record<Source, number> => ({ cash: 0, kaspi: 0, halyk: 0, ...(byKey(ops, o => o.source) as Partial<Record<Source, number>>) });
export const byCat = (ops: Op[]) =>
  Object.entries(byKey(ops, o => o.cat)).sort((a, b) => b[1] - a[1]);

/** Сравнение с прошлым месяцем. Незаконченный месяц сравниваем с теми же числами прошлого. */
export function delta(all: Op[], m: string, now: string) {
  const ops = counted(all), prev = addMonths(m, -1);
  const partial = m === monthOf(now);
  const day = partial ? Math.min(Number(now.slice(8)), daysIn(prev)) : daysIn(prev);
  const cur = sum(inMonth(ops, m));
  const was = sum(between(ops, prev + '-01', `${prev}-${String(day).padStart(2, '0')}`));
  return { cur, was, pct: was ? Math.round(((cur - was) / was) * 100) : null, partial, day, prev };
}

/** Сколько можно потратить сегодня, чтобы уложиться в общий лимит */
export function allowance(all: Op[], limits: Limits, now: string) {
  if (!limits.total) return null;
  const ops = inMonth(counted(all), monthOf(now));
  const spentToday = sum(ops.filter(o => o.date === now));
  const before = sum(ops.filter(o => o.date < now));
  const daysLeft = daysIn(monthOf(now)) - Number(now.slice(8)) + 1;
  return { today: Math.floor((limits.total - before) / daysLeft) - spentToday, daysLeft, left: limits.total - before - spentToday };
}

export function topDay(ops: Op[]) {
  return Object.entries(byKey(ops, o => o.date)).sort((a, b) => b[1] - a[1])[0] ?? null;
}
export const biggest = (ops: Op[]) => ops.filter(o => o.kind === 'out').sort((a, b) => b.amount - a.amount)[0] ?? null;

export function groupTitles(ops: Op[]) {
  const g = new Map<string, { title: string; count: number; total: number }>();
  for (const o of ops) {
    if (o.kind !== 'out') continue;
    const k = ruleKey(o.title), x = g.get(k) ?? { title: o.title, count: 0, total: 0 };
    x.count++; x.total += o.amount;
    g.set(k, x);
  }
  return [...g.values()];
}
export const lastDays = (ops: Op[], now: string, n: number) => between(ops, addDays(now, 1 - n), now);
