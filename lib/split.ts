import type { Op } from './types.ts';
import { cat } from './categories.ts';
import { t } from './i18n.ts';

/*
 * Одна оплата за разное: на заправке бензин и сок приходят одной суммой. Человек отделяет часть, и она становится своей операцией,
 * а в исходной остаётся остаток. Сумма всех частей всегда равна сумме из банка, она хранится в full.
 */
const cents = (n: number) => Math.round(n * 100) / 100;
/** Сумма до разделения: по ней узнаём операцию в новой выписке */
export const fullOf = (o: Op) => o.full ?? o.amount;
export const partsOf = (all: Op[], id: string) => all.filter(o => o.part === id);
export const canSplit = (o: Op) => o.kind === 'out' && !o.own && !o.part && o.cat !== 'withdraw' && o.amount > 1;

export function split(o: Op, x: { amount: number; cat: string; title: string }, id: string): [Op, Op] | null {
  const amount = cents(x.amount);
  if (!canSplit(o) || !(amount > 0) || amount >= o.amount) return null;
  // Название места остаётся у исходной операции, иначе её категория переписала бы и отделённую часть
  const typed = x.title.trim(), title = typed && typed.toLowerCase() !== o.title.toLowerCase() ? typed : t(cat(x.cat).name);
  const { id: _, items: _i, url: _u, orig: _o, raw: _r, firm: _f, soft: _s, full: _a, ...rest } = o;
  return [{ ...o, amount: cents(o.amount - amount), full: fullOf(o) }, { ...rest, id, title, cat: x.cat, amount, note: '', part: o.id }];
}
/** Возвращает часть обратно. Если исходной операции уже нет, меняться нечему */
export function unsplit(all: Op[], part: Op): Op | null {
  const o = all.find(x => x.id === part.part);
  if (!o) return null;
  const last = partsOf(all, o.id).every(x => x.id === part.id);
  return { ...o, amount: cents(o.amount + part.amount), full: last ? undefined : o.full };
}
/** Что ещё поменять вместе с исправленной операцией, чтобы части и остаток сходились */
export function follow(all: Op[], was: Op, now: Op): Op[] {
  const parent = was.part && all.find(x => x.id === was.part);
  if (parent) return [{ ...parent, amount: cents(parent.amount + was.amount - now.amount) }];
  return partsOf(all, was.id).map(x => ({ ...x, date: now.date, source: now.source, excluded: now.excluded, own: now.own }));
}
