import type { Op, Plan, Profile } from './types.ts';
import { addMonths, daysBetween, daysIn, monthOf } from './dates.ts';
import { counted } from './stats.ts';
import { ruleKey } from './categories.ts';

export interface Regular {
  id: string; title: string; amount: number; day: number; cat: string;
  /** Следующее ожидаемое списание */
  next: string;
  manual: boolean;
  months: number; total: number;
  /** Прошлая сумма, если платёж подорожал или подешевел */
  was?: number;
  source?: string;
  paid?: number; count?: number;
}
const STEADY = new Set(['subs', 'phone', 'home', 'loan', 'study', 'beauty']);
const at = (m: string, day: number) => `${m}-${String(Math.min(day, daysIn(m))).padStart(2, '0')}`;
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

/** Находит платежи, которые повторяются раз в месяц примерно в один день и на близкую сумму */
export function findRegular(all: Op[], now: string): Regular[] {
  const groups = new Map<string, Op[]>();
  for (const o of counted(all)) if (o.kind === 'out' && o.cat !== 'withdraw' && o.cat !== 'fee' && o.date > addMonths(monthOf(now), -7)) {
    const k = ruleKey(o.title);
    groups.set(k, [...(groups.get(k) ?? []), o]);
  }
  const res: Regular[] = [];
  for (const [k, list] of groups) {
    list.sort((a, b) => a.date.localeCompare(b.date));
    const months = new Set(list.map(o => monthOf(o.date))), need = STEADY.has(list[0].cat) ? 2 : 3;
    // Больше одной оплаты в месяц — это привычка, а не регулярный платёж
    if (months.size < need || list.length > months.size) continue;
    const gaps = list.slice(1).map((o, i) => daysBetween(list[i].date, o.date));
    if (gaps.some(g => g < 24 || g > 37)) continue;
    const last = list.at(-1)!, prev = list.at(-2)!, mid = median(list.map(o => o.amount));
    if (list.some(o => Math.abs(o.amount - mid) / mid > (STEADY.has(o.cat) ? 0.4 : 0.15))) continue;
    if (daysBetween(last.date, now) > 45) continue;
    const day = median(list.map(o => Number(o.date.slice(8))));
    res.push({ id: 'auto:' + k, title: last.title, amount: last.amount, day, cat: last.cat, next: at(addMonths(monthOf(last.date), 1), day), manual: false, months: months.size, total: list.reduce((s, o) => s + o.amount, 0),
      was: Math.abs(last.amount - prev.amount) / prev.amount >= 0.02 ? prev.amount : undefined, source: last.source });
  }
  return res;
}

const monthsSince = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));

function manual(p: Plan, now: string): Regular | null {
  const m = monthOf(now), next = at(m, p.day) >= now ? at(m, p.day) : at(addMonths(m, 1), p.day);
  let paid: number | undefined;
  if (p.count && p.start) {
    paid = Math.min(p.count, Math.max(0, monthsSince(p.start, m) + (at(m, p.day) < now ? 1 : 0)));
    if (paid >= p.count) return null;
  }
  return { id: p.id, title: p.title, amount: p.amount, day: p.day, cat: p.cat, next: p.start && at(p.start, p.day) > next ? at(p.start, p.day) : next, manual: true, months: 0, total: 0, paid, count: p.count };
}

/** Все регулярные платежи по порядку дат: найденные в операциях и добавленные вручную */
export function regular(ops: Op[], profile: Pick<Profile, 'plans' | 'notPlans'>, now: string): Regular[] {
  const mine = profile.plans.flatMap(p => manual(p, now) ?? []), names = new Set(mine.map(p => ruleKey(p.title)));
  const found = findRegular(ops, now).filter(r => !profile.notPlans.includes(r.id) && !names.has(ruleKey(r.title)));
  return [...mine, ...found].sort((a, b) => a.next.localeCompare(b.next) || b.amount - a.amount);
}

/** Обычный месячный доход: среднее по последним трём полным месяцам, в которых он был */
export function usualIncome(ops: Op[], now: string) {
  const list = counted(ops).filter(o => o.kind === 'in'), sums = [1, 2, 3].map(i => list.filter(o => monthOf(o.date) === addMonths(monthOf(now), -i)).reduce((s, o) => s + o.amount, 0)).filter(Boolean);
  return sums.length ? sums.reduce((a, b) => a + b, 0) / sums.length : 0;
}
