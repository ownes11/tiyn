import type { Limits, Op } from './types.ts';
import { cat, ruleKey } from './categories.ts';
import { addMonths, dayMonth, daysIn, monthName, monthOf } from './dates.ts';
import { counted, groupTitles, inMonth, sum } from './stats.ts';
import { plural, tenge } from './format.ts';
import { isPerson } from './review.ts';
import { t } from './i18n.ts';

const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
/** Название без служебного «Перевод: »; само переводится на экране */
const name = (o: Pick<Op, 'title'>) => o.title.replace(/^Перевод: /, '');

/** Последний месяц, в котором есть операции: с него и стоит начинать показ */
export function lastMonth(ops: Op[], now: string): string {
  const last = ops.reduce((a, o) => (o.date > a && o.date <= now ? o.date : a), '').slice(0, 7);
  return last || monthOf(now);
}

/** Полные месяцы до m, за которые есть данные: не больше трёх. Месяц, с середины которого начались записи, не берём. */
export function fullMonths(ops: Op[], m: string): string[] {
  const first = ops.reduce((a, o) => (o.date < a ? o.date : a), '9999');
  const from = Number(first.slice(8)) <= 5 ? first.slice(0, 7) : addMonths(first.slice(0, 7), 1);
  return [1, 2, 3].map(i => addMonths(m, -i)).filter(x => x >= from && ops.some(o => monthOf(o.date) === x));
}
/** Сколько обычно уходит на категорию за месяц: середина последних полных месяцев. Пусто, если сравнивать не с чем. */
export function usual(all: Op[], m: string): Record<string, number> | null {
  const months = fullMonths(all, m);
  if (!months.length) return null;
  const base = counted(all).filter(o => o.kind === 'out'), sums = months.map(x => { const r: Record<string, number> = {}; for (const o of inMonth(base, x)) r[o.cat] = (r[o.cat] ?? 0) + o.amount; return r; });
  const r: Record<string, number> = {};
  for (const c of new Set(sums.flatMap(s => Object.keys(s)))) r[c] = median(sums.map(s => s[c] ?? 0));
  return r;
}

export interface Odd { id: string; kind: 'double' | 'place' | 'cat' | 'grow'; op?: Op; cat: string; title: string; text: string; extra: number }
// Платежи, которые и должны быть крупными: сравнивать их с кофе нет смысла
const BIG_BY_NATURE = new Set(['loan', 'home', 'work', 'transfer', 'family', 'gift', 'charity', 'debt', 'withdraw', 'travel', 'study', 'gov', 'fee', 'other']);
/**
 * Нетипичные траты месяца. Сравниваем только с вашей собственной историей:
 * возможное двойное списание, покупка намного дороже обычной и категория, которая резко выросла.
 */
export function unusual(all: Op[], m: string, now: string, okay: string[] = []): Odd[] {
  const base = counted(all).filter(o => o.kind === 'out').sort((a, b) => a.date.localeCompare(b.date)), list = inMonth(base, m), res: Odd[] = [];
  const total = sum(list), floor = Math.max(3000, total * 0.015);

  // Дважды одна и та же сумма в одном месте за один день
  const same = new Map<string, Op[]>();
  for (const o of list) if (o.stmt && o.amount >= 1000 && !isPerson(o) && !['transport', 'withdraw', 'fee'].includes(o.cat)) {
    const k = [o.date, ruleKey(o.title), o.amount, o.source].join('|');
    same.set(k, [...(same.get(k) ?? []), o]);
  }
  for (const g of same.values()) if (g.length > 1) res.push({ id: 'double:' + g[0].id, kind: 'double', op: g[1], cat: g[0].cat, extra: g[0].amount * (g.length - 1),
    title: t('Одинаковые списания: {0}', name(g[0])), text: t('{0}: {1} {2} по {3}. Проверьте, не списали ли деньги дважды.', dayMonth(g[0].date), g.length, plural(g.length, 'раз', 'раза', 'раз'), tenge(g[0].amount)) });

  const byPlace = new Map<string, Op[]>(), byCat = new Map<string, number[]>(), doubled = new Set([...same.values()].filter(g => g.length > 1).flat().map(o => o.id));
  const from = addMonths(m, -6);
  for (const o of base) {
    if (monthOf(o.date) < from || monthOf(o.date) > m) continue;
    const k = ruleKey(o.title), past = byPlace.get(k) ?? [], cats = byCat.get(o.cat) ?? [];
    if (monthOf(o.date) === m && o.cat !== 'withdraw' && !doubled.has(o.id)) {
      const mid = past.length >= 4 ? median(past.map(x => x.amount)) : 0;
      if (mid && o.amount >= mid * 2.5 && o.amount - mid >= floor && !past.some(x => x.amount >= o.amount * 0.8)) {
        res.push({ id: 'place:' + o.id, kind: 'place', op: o, cat: o.cat, extra: o.amount - mid, title: t('{0}: намного больше обычного', name(o)), text: t('{0} вы отдали {1}. Обычно здесь около {2}.', dayMonth(o.date), tenge(o.amount), tenge(mid)) });
      } else if (!mid && cats.length >= 10 && !BIG_BY_NATURE.has(o.cat)) {
        const s = [...cats].sort((a, b) => a - b), q1 = s[Math.floor(s.length * 0.25)], q3 = s[Math.floor(s.length * 0.75)], c = median(s);
        if (o.amount > q3 + 3 * (q3 - q1) && o.amount >= c * 3 && o.amount - c >= floor) res.push({ id: 'cat:' + o.id, kind: 'cat', op: o, cat: o.cat, extra: o.amount - c,
          title: t('Крупная трата: {0}', name(o)), text: t('{0}: {1}. Обычная покупка в категории «{2}» около {3}.', dayMonth(o.date), tenge(o.amount), t(cat(o.cat).name), tenge(c)) });
      }
    }
    past.push(o); byPlace.set(k, past); cats.push(o.amount); byCat.set(o.cat, cats);
  }

  const norm = usual(all, m), sums: Record<string, number> = {};
  for (const o of list) sums[o.cat] = (sums[o.cat] ?? 0) + o.amount;
  if (norm) for (const [c, v] of Object.entries(sums)) {
    const u = norm[c] ?? 0;
    if (c === 'withdraw' || c === 'other' || !u || v < u * 1.5 || v - u < Math.max(5000, total * 0.03)) continue;
    res.push({ id: `grow:${m}:${c}`, kind: 'grow', cat: c, extra: v - u, title: t('Категория «{0}» выросла', t(cat(c).name)), text: t('За месяц {0}, а обычно около {1}.', tenge(v), tenge(u)) });
  }
  const order = { double: 0, place: 1, cat: 1, grow: 2 };
  return res.filter(x => !okay.includes(x.id)).sort((a, b) => order[a.kind] - order[b.kind] || b.extra - a.extra).slice(0, 8);
}

export interface Tip { id: string; cat: string; title: string; text: string; save: number }
const FLEX = new Set(['cafe', 'rest', 'fun', 'shop', 'beauty', 'transport', 'food', 'market']);
const DELIVERY = /^(Wolt|Glovo|Яндекс Еда|Chocofood|Uber Eats)$/;
/** Советы строятся на ваших же цифрах: сколько стоит вернуться к своему обычному месяцу или сходить на несколько раз меньше */
export function tips(all: Op[], m: string): Tip[] {
  const list = inMonth(counted(all), m).filter(o => o.kind === 'out'), total = sum(list), norm = usual(all, m), res: Tip[] = [];
  if (!total) return [];
  const cats = new Map<string, Op[]>();
  for (const o of list) cats.set(o.cat, [...(cats.get(o.cat) ?? []), o]);
  for (const [c, ops] of cats) {
    if (!FLEX.has(c)) continue;
    const v = sum(ops), u = norm?.[c] ?? 0, n = t(cat(c).name);
    if (u && v > u * 1.15 && v - u >= 2000) res.push({ id: 'back:' + c, cat: c, save: v - u, title: t('Вернуться к своему обычному: {0}', n), text: t('В этом месяце {0}, обычно {1}.', tenge(v), tenge(u)) });
    else if (['cafe', 'rest', 'transport', 'fun'].includes(c) && ops.length >= 8 && v > total * 0.05) {
      const less = Math.max(2, Math.round(ops.length / 4)), avg = v / ops.length;
      res.push({ id: 'less:' + c, cat: c, save: less * avg, title: t('{0}: на {1} {2} меньше', n, less, plural(less, 'раз', 'раза', 'раз')), text: t('Сейчас {0} {1} в месяц, в среднем по {2}.', ops.length, plural(ops.length, 'раз', 'раза', 'раз'), tenge(avg)) });
    }
  }
  const food = list.filter(o => DELIVERY.test(o.title));
  if (food.length >= 4 && !res.some(x => x.cat === 'cafe')) { const half = Math.floor(food.length / 2); res.push({ id: 'delivery', cat: 'cafe', save: (sum(food) / food.length) * half, title: t('Доставка еды: половину заказов забрать самому или приготовить'), text: t('За месяц {0} {1} на {2}.', food.length, plural(food.length, 'заказ', 'заказа', 'заказов'), tenge(sum(food))) }); }
  const subs = groupTitles(list.filter(o => o.cat === 'subs')).sort((a, b) => a.total - b.total);
  if (subs.length >= 2) res.push({ id: 'subs', cat: 'subs', save: subs[0].total, title: t('Проверить подписки'), text: t('Их {0}: {1}. Отключите хотя бы ту, которой не пользуетесь.', subs.length, subs.slice(0, 4).map(x => x.title).join(', ')) });
  const fees = sum(cats.get('fee') ?? []);
  if (fees >= 500) res.push({ id: 'fee', cat: 'fee', save: fees, title: t('Не платить банку комиссии'), text: t('За месяц ушло {0}. Посмотрите, за что: перевод в другой банк, снятие или обслуживание карты.', tenge(fees)) });
  return res.sort((a, b) => b.save - a.save).slice(0, 4);
}

const up = (n: number, step: number) => Math.ceil(n / step) * step;
/** Лимиты по прошлым тратам: обычная сумма, округлённая вверх. from — месяцы, по которым посчитано. */
export function suggestLimits(all: Op[], now: string): (Limits & { from: string[] }) | null {
  let months = fullMonths(all, monthOf(now)), base = usual(all, monthOf(now));
  if (!base) {
    // Полного месяца ещё нет: берём последний с данными
    const m = lastMonth(all, now);
    if (m === monthOf(now)) return null;
    months = [m]; base = {};
    for (const o of inMonth(counted(all), m)) if (o.kind === 'out') base[o.cat] = (base[o.cat] ?? 0) + o.amount;
  }
  const cats: Record<string, number> = {};
  let total = 0;
  for (const [c, v] of Object.entries(base)) { total += v; if (v >= 1000 && !['withdraw', 'transfer', 'other', 'debt', 'fee', 'gift', 'charity'].includes(c)) cats[c] = up(v, v < 20000 ? 1000 : 5000); }
  return total ? { total: up(total, 5000), cats, from: months } : null;
}
export const monthsText = (list: string[]) => [...list].reverse().map(m => monthName(m).toLowerCase()).join(', ');

/** Траты с начала месяца нарастающим итогом: этот месяц и прошлый */
export function pace(all: Op[], m: string, now: string) {
  const base = counted(all).filter(o => o.kind === 'out'), line = (x: string, days: number) => { const d = Array.from({ length: days }, () => 0); for (const o of inMonth(base, x)) { const i = Number(o.date.slice(8)) - 1; if (i < days) d[i] += o.amount; } let s = 0; return d.map(v => (s += v)); };
  const prev = addMonths(m, -1), was = line(prev, daysIn(prev));
  return { days: daysIn(m), cur: line(m, m === monthOf(now) ? Number(now.slice(8)) : daysIn(m)), was: was.at(-1) ? was : null, prev };
}
