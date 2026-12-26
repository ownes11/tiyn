import type { Op, Relative } from './types.ts';
import { guess, personOf, ruleKey } from './categories.ts';
import { OWN_RULE } from './import.ts';
import { counted, inMonth, sum } from './stats.ts';
import { isPerson } from './review.ts';
import { addMonths } from './dates.ts';

/** Разделы, где траты собраны по людям и местам, а не по дням */
export type SectionId = 'family' | 'work';

export const RELATIVES: [Relative, string][] = [['husband', 'Муж'], ['wife', 'Жена'], ['child', 'Дети'], ['mother', 'Мама'], ['father', 'Папа'], ['sibling', 'Брат, сестра'], ['kin', 'Другие близкие']];
// Только целые слова: «Мамыр», «Балауса» и «Ағабек» — это имена
const WORDS: [string, Relative][] = [
  ['муж мужу күйеуім күйеуіме', 'husband'], ['жена жене әйелім әйеліме', 'wife'], ['сын сыну дочь дочери дочка дочке дети детям ребенок ребенку балам балама ұлым ұлыма қызым қызыма', 'child'],
  ['мама маме мамочка анам анама апам апама', 'mother'], ['папа папе әкем әкеме', 'father'], ['брат брату сестра сестре ағам ағама інім ініме әпкем әпкеме', 'sibling'],
];
/** «Перевод: Айгүл С.» и запись наличными «Айгүл С.» относятся к одному человеку */
export const whoKey = (title: string) => ruleKey(personOf({ title }));
/** Кем приходится: как отметил человек, иначе по самому слову «Мама», «Сыну» */
export const relativeOf = (title: string, family: Record<string, Relative>): Relative | undefined => {
  const k = whoKey(title);
  return Object.hasOwn(family, k) ? family[k] : WORDS.find(([w]) => w.split(' ').includes(k.split(' ')[0]))?.[1];
};

export interface Line { key: string; name: string; total: number; count: number; back: number; person: boolean }
export interface SectionView { total: number; share: number; year: number; back: number; lines: Line[]; bars: { month: string; total: number }[] }
/** Раздел за месяц: сколько ушло, кому и куда, и шесть месяцев для сравнения */
export function section(all: Op[], id: SectionId, m: string, end = m): SectionView {
  const base = counted(all), mine = base.filter(o => o.kind === 'out' && o.cat === id), keys = new Set(mine.map(o => whoKey(o.title)));
  // Для семьи показываем и то, что эти же люди прислали вам
  const got = id === 'family' ? base.filter(o => o.kind === 'in' && isPerson(o) && keys.has(whoKey(o.title))) : [];
  const lines = new Map<string, Line>();
  for (const o of [...inMonth(mine, m), ...inMonth(got, m)]) {
    const key = whoKey(o.title), x = lines.get(key) ?? { key, name: personOf(o), total: 0, count: 0, back: 0, person: false };
    if (o.kind === 'out') { x.total += o.amount; x.count++; } else x.back += o.amount;
    x.person ||= isPerson(o);
    lines.set(key, x);
  }
  const total = sum(inMonth(mine, m)), spent = sum(inMonth(base, m));
  return {
    total, share: spent ? (total / spent) * 100 : 0, year: sum(mine.filter(o => o.date.startsWith(m.slice(0, 4)))), back: sum(inMonth(got, m), 'in'),
    lines: [...lines.values()].sort((a, b) => b.total - a.total || b.back - a.back),
    bars: Array.from({ length: 6 }, (_, i) => { const month = addMonths(end, i - 5); return { month, total: sum(inMonth(mine, month)) }; }),
  };
}

export interface Pick { key: string; title: string; name: string; count: number; total: number; cat: string; on: boolean }
/** Кого и что можно отметить в разделе: для семьи только люди, для работы и люди, и места */
export function choices(all: Op[], id: SectionId): Pick[] {
  const res = new Map<string, Pick & { last: string }>();
  for (const o of all) {
    if (o.kind !== 'out' || o.own || o.excluded || ['withdraw', 'fee', 'loan', 'debt'].includes(o.cat)) continue;
    if (id === 'family' && !isPerson(o) && o.cat !== 'family') continue;
    const key = ruleKey(o.title), x = res.get(key) ?? { key, title: o.title, name: personOf(o), count: 0, total: 0, cat: o.cat, on: false, last: '' };
    x.count++; x.total += o.amount;
    if (o.date >= x.last) { x.last = o.date; x.cat = o.cat; }
    x.on ||= o.cat === id;
    res.set(key, x);
  }
  return [...res.values()].sort((a, b) => Number(b.on) - Number(a.on) || b.total - a.total);
}

export interface Marked { ops: Op[]; was: Op[]; rules: Record<string, string> }
/** Одно решение про человека или место: запоминаем правило и меняем все его операции, прошлые и будущие */
export function mark(all: Op[], rules: Record<string, string>, key: string, c: string): Marked {
  const next = { ...rules, [key]: c }, back = '+' + key, was = all.filter(o => ruleKey(o.title) === key && !o.own && !o.excluded);
  if (c === 'debt') next[back] = 'debt-in';
  else if (c === OWN_RULE) next[back] = OWN_RULE;
  else if (next[back] === 'debt-in' || next[back] === OWN_RULE) delete next[back];
  const ops = was.map((o): Op => {
    if (c === OWN_RULE) return { ...o, own: 'own' };
    if (o.kind === 'out') return { ...o, cat: c, soft: undefined };
    return { ...o, cat: c === 'debt' ? 'debt-in' : o.cat === 'debt-in' ? 'people-in' : o.cat };
  });
  return { ops, was, rules: next };
}
/** Убрать из раздела: правило забываем, категорию подбираем заново */
export function unmark(all: Op[], rules: Record<string, string>, key: string, id: SectionId): Marked {
  const { [key]: _, ...next } = rules, was = all.filter(o => ruleKey(o.title) === key && o.kind === 'out' && o.cat === id);
  const g = was.length ? guess(was[0].title, next) : null, c = !was.length || isPerson(was[0]) ? 'transfer' : g!.kind === 'out' && g!.cat !== id ? g!.cat : 'other';
  return { ops: was.map(o => ({ ...o, cat: c })), was, rules: next };
}
