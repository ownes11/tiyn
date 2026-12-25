import type { Op, Limits, Source } from './types.ts';
import { addDays, addMonths, daysIn, lastDay, monthOf } from './dates.ts';
import { isDebt, ruleKey } from './categories.ts';

const cache = new WeakMap<Op[], Op[]>();
/**
 * Операции, из которых складываются траты и доходы. Не входят: исключённые вручную, переводы между своими счетами,
 * деньги в долг и та часть снятых наличных, которую уже объясняют записанные наличные траты.
 * Передавать нужно весь список: снятие в октябре может объяснять трату в ноябре.
 */
export function counted(ops: Op[]): Op[] {
  const old = cache.get(ops);
  if (old) return old;
  const left = cashLeft(ops);
  const r = ops.flatMap(o => {
    if (o.excluded || o.own || isDebt(o)) return [];
    if (!left.has(o.id)) return [o];
    const rest = left.get(o.id)!.left;
    return rest <= 0 ? [] : rest === o.amount ? [o] : [{ ...o, amount: rest }];
  });
  cache.set(ops, r);
  return r;
}

export interface Wallet { left: number; spent: { op: Op; sum: number }[] }
/** Для каждого снятия: что из него уже потрачено. Если снятие не указано, наличные расходуются по очереди, начиная с самых старых. */
export function cashLeft(ops: Op[]): Map<string, Wallet> {
  const res = new Map<string, Wallet>(), pool: { id: string | null; sum: number }[] = [];
  const cash = ops.filter(o => !o.excluded && (o.source === 'cash' || o.own === 'cashin' || isWithdraw(o)));
  // Сначала траты, для которых человек сам указал снятие
  const paid = new Map<string, number>();
  for (const o of cash) if (isWithdraw(o)) res.set(o.id, { left: o.amount, spent: [] });
  for (const o of cash) {
    const w = o.wallet && o.kind === 'out' && o.source === 'cash' ? res.get(o.wallet) : undefined, use = w ? Math.min(w.left, o.amount) : 0;
    if (w && use > 0) { w.left -= use; w.spent.push({ op: o, sum: use }); paid.set(o.id, use); }
  }
  // В один день сначала считаем снятие, потом траты
  const order = (o: Op) => (isWithdraw(o) || (o.kind === 'in' && o.own !== 'cashin') ? 0 : 1);
  for (const o of cash.sort((a, b) => a.date.localeCompare(b.date) || order(a) - order(b) || a.createdAt - b.createdAt)) {
    if (isWithdraw(o)) { const { left } = res.get(o.id)!; if (left > 0) pool.push({ id: o.id, sum: left }); continue; }
    if (o.kind === 'in' && o.own !== 'cashin') { pool.push({ id: null, sum: o.amount }); continue; }
    let need = o.amount - (paid.get(o.id) ?? 0);
    while (need > 0 && pool.length) {
      const p = pool[0], use = Math.min(p.sum, need);
      if (p.id) { const w = res.get(p.id)!; w.left -= use; w.spent.push({ op: o, sum: use }); }
      p.sum -= use; need -= use;
      if (p.sum <= 0) pool.shift();
    }
  }
  return res;
}
export const isWithdraw = (o: Op) => o.kind === 'out' && o.cat === 'withdraw' && o.source !== 'cash' && !o.own;

export const between = (ops: Op[], from: string, to: string) => ops.filter(o => o.date >= from && o.date <= to);
export const sum = (ops: Op[], kind: 'out' | 'in' = 'out') => ops.reduce((s, o) => s + (o.kind === kind ? o.amount : 0), 0);
export const inMonth = (ops: Op[], m: string) => ops.filter(o => monthOf(o.date) === m);

export function byKey<K extends string>(ops: Op[], key: (o: Op) => K, kind: 'out' | 'in' = 'out') {
  const r = {} as Record<K, number>;
  for (const o of ops) if (o.kind === kind) r[key(o)] = (r[key(o)] ?? 0) + o.amount;
  return r;
}
export const bySource = (ops: Op[]): Record<Source, number> => ({ cash: 0, kaspi: 0, halyk: 0, ...(byKey(ops, o => o.source) as Partial<Record<Source, number>>) });
export const byCat = (ops: Op[], kind: 'out' | 'in' = 'out') =>
  Object.entries(byKey(ops, o => o.cat, kind)).sort((a, b) => b[1] - a[1]);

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

export interface Group { key: string; title: string; count: number; total: number; cat: string }
export function groupTitles(ops: Op[], kind: 'out' | 'in' = 'out'): Group[] {
  const g = new Map<string, Group>();
  for (const o of ops) {
    if (o.kind !== kind) continue;
    const k = ruleKey(o.title), x = g.get(k) ?? { key: k, title: o.title, count: 0, total: 0, cat: o.cat };
    x.count++; x.total += o.amount;
    g.set(k, x);
  }
  return [...g.values()];
}
export const lastDays = (ops: Op[], now: string, n: number) => between(ops, addDays(now, 1 - n), now);
export const monthEnd = (m: string, now: string) => (m === monthOf(now) ? now : lastDay(m));
