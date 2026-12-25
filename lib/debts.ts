import type { Op } from './types.ts';
import { isDebt, personOf, ruleKey } from './categories.ts';

export interface Balance { key: string; name: string; /** Больше нуля — должны мне, меньше — должен я */ sum: number; ops: Op[]; since: string }

/** Кто кому должен: складываем все операции с человеком, отмеченные как долг */
export function balances(ops: Op[]): Balance[] {
  const m = new Map<string, Balance>();
  for (const o of [...ops].filter(o => isDebt(o) && !o.excluded).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)) {
    const name = personOf(o), key = ruleKey(name), b = m.get(key) ?? { key, name, sum: 0, ops: [], since: o.date };
    if (Math.abs(b.sum) < 1) b.since = o.date;
    b.sum += o.kind === 'out' ? o.amount : -o.amount;
    b.ops.push(o);
    m.set(key, b);
  }
  return [...m.values()].sort((a, b) => Math.abs(b.sum) - Math.abs(a.sum));
}
