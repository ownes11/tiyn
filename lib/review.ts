import type { Kind, Op } from './types.ts';
import { personOf, ruleFor } from './categories.ts';
import { counted, inMonth } from './stats.ts';
import { merchant } from './merchants.ts';

export interface Unknown { key: string; title: string; raw?: string; kind: Kind; ops: Op[]; total: number; person?: boolean }
export const isPerson = (o: Pick<Op, 'title'>) => /^Перевод: (?!карта )/.test(o.title);

/** Места, для которых приложение не подобрало категорию и человек её ещё не назвал */
export function unknown(ops: Op[], rules: Record<string, string>): Unknown[] {
  return collect(ops, rules, o => o.cat === 'other' || o.cat === 'other-in');
}
/** Переводы людям, про которые ещё не сказано, за что они: банк в выписке этого не пишет */
export function unnamed(ops: Op[], rules: Record<string, string>): Unknown[] {
  return collect(ops, rules, o => o.kind === 'out' && o.cat === 'transfer' && isPerson(o)).map(u => ({ ...u, title: personOf(u), person: true }));
}
function collect(ops: Op[], rules: Record<string, string>, want: (o: Op) => boolean): Unknown[] {
  const m = new Map<string, Unknown>();
  for (const o of ops) {
    if (o.own || o.excluded || o.demo || o.part || !o.stmt || !want(o)) continue;
    const key = ruleFor(o);
    if (Object.hasOwn(rules, key)) continue;
    const u = m.get(key) ?? { key, title: o.title, raw: o.raw, kind: o.kind, ops: [], total: 0 };
    u.ops.push(o); u.total += o.amount;
    m.set(key, u);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}
/** Всё, что стоит разобрать, от самого крупного: сначала траты, потом поступления */
export const pending = (ops: Op[], rules: Record<string, string>) => [...unknown(ops, rules), ...unnamed(ops, rules)].sort((a, b) => Number(a.kind === 'in') - Number(b.kind === 'in') || b.total - a.total);

/** Места, категорию которых Tiyn выбрал сам по виду деятельности компании, и человек её ещё не подтвердил */
export function approx(ops: Op[]): Unknown[] {
  const m = new Map<string, Unknown>();
  for (const o of ops) if (o.soft && !o.own && !o.excluded) {
    const key = ruleFor(o), u = m.get(key) ?? { key, title: o.title, raw: o.raw, kind: o.kind, ops: [], total: 0 };
    u.ops.push(o); u.total += o.amount; m.set(key, u);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}
/** Что было в те же дни: по соседним покупкам легче вспомнить, где вы были */
export function nearby(ops: Op[], u: Unknown, limit = 5): { op: Op; same: string[] }[] {
  const mine = new Set(u.ops.map(o => o.id));
  return [...u.ops].sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit).map(op => {
    const rest = ops.filter(o => o.date === op.date && !mine.has(o.id) && !o.own && o.kind === 'out' && o.cat !== 'fee');
    // Сначала известные места: они говорят больше, чем ещё одно незнакомое ИП
    return { op, same: [...new Set([...rest].sort((a, b) => Number(!merchant(a.raw ?? a.title)) - Number(!merchant(b.raw ?? b.title)) || b.amount - a.amount).map(o => o.title))].slice(0, 3) };
  });
}

export interface Clarity { total: number; dark: number; pct: number; soft: number }
/**
 * Про какую часть трат понятно, на что они ушли. Неясными считаем места без категории, переводы людям без пометки и неразобранные наличные.
 * Без месяца считает по всем операциям.
 */
export function clarity(ops: Op[], rules: Record<string, string>, m?: string): Clarity {
  const base = counted(ops), list = (m ? inMonth(base, m) : base).filter(o => o.kind === 'out');
  let total = 0, dark = 0, soft = 0;
  for (const o of list) {
    total += o.amount;
    if (o.soft) soft += o.amount;
    if (o.cat === 'withdraw' || ((o.cat === 'other' || o.cat === 'transfer') && !Object.hasOwn(rules, ruleFor(o)) && !o.demo && o.stmt)) dark += o.amount;
  }
  return { total, dark, pct: total ? Math.floor((1 - dark / total) * 100) : 100, soft: total ? Math.round((soft / total) * 100) : 0 };
}
