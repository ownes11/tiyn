import type { Kind, Op } from './types.ts';
import { ruleFor } from './categories.ts';

export interface Unknown { key: string; title: string; raw?: string; kind: Kind; ops: Op[]; total: number }
/** Места, для которых приложение не подобрало категорию и человек её ещё не назвал */
export function unknown(ops: Op[], rules: Record<string, string>): Unknown[] {
  const m = new Map<string, Unknown>();
  for (const o of ops) {
    if (o.own || o.excluded || o.demo || !o.stmt || (o.cat !== 'other' && o.cat !== 'other-in')) continue;
    const key = ruleFor(o);
    if (Object.hasOwn(rules, key)) continue;
    const u = m.get(key) ?? { key, title: o.title, raw: o.raw, kind: o.kind, ops: [], total: 0 };
    u.ops.push(o); u.total += o.amount;
    m.set(key, u);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}
