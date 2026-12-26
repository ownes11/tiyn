import type { Op } from './types.ts';
import { ruleKey } from './categories.ts';
import { plural, tenge } from './format.ts';
import { show } from './report.ts';
import { isPerson, pending } from './review.ts';
import { t } from './i18n.ts';

/*
 * Подборки — готовые вопросы к своим тратам. Фильтр полезен каждый день, только если его не надо настраивать:
 * человек видит, сколько операций в подборке, нажимает и сразу получает ответ одной фразой.
 */
export type LensId = 'big' | 'small' | 'often' | 'fresh' | 'people' | 'dark' | 'in';
export interface Lens { id: LensId; name: string; icon: string; color: string; ids: Set<string>; count: number; total: number; note: string }
export const SMALL = 2000;
const total = (l: Op[]) => l.reduce((s, o) => s + o.amount, 0);

/** list — учитываемые операции выбранного времени, all — вся история: по ней видно, где человек платит впервые */
export function lenses(list: Op[], all: Op[], rules: Record<string, string>): Lens[] {
  const out = list.filter(o => o.kind === 'out'), spent = total(out), first = list.reduce((a, o) => (o.date < a ? o.date : a), '9999'), res: Lens[] = [];
  const add = (id: LensId, name: string, icon: string, color: string, ops: Op[], note: (sum: number) => string) => { if (ops.length) { const v = total(ops); res.push({ id, name, icon, color, ids: new Set(ops.map(o => o.id)), count: ops.length, total: v, note: note(v) }); } };
  // Снятие и просто переводы не место, куда можно вернуться
  const shop = out.filter(o => !isPerson(o) && !['withdraw', 'fee', 'loan', 'transfer'].includes(o.cat)), places = new Map<string, Op[]>();
  for (const o of shop) { const k = ruleKey(o.title); places.set(k, [...(places.get(k) ?? []), o]); }

  const big: Op[] = [];
  let sum = 0;
  for (const o of [...out].sort((a, b) => b.amount - a.amount)) { if (sum >= spent / 2) break; big.push(o); sum += o.amount; }
  // Если половина денег ушла на половину покупок, крупных среди них нет
  if (out.length >= 5 && big.length <= out.length * 0.4) add('big', t('Крупные'), 'up', '#F5A524', big, v => t('На {0} {1} ушло {2}: это половина всех денег.', big.length, plural(big.length, 'операцию', 'операции', 'операций'), tenge(v)));
  const small = out.filter(o => o.amount < SMALL && o.cat !== 'fee');
  if (small.length >= 3) add('small', t('Мелочи'), 'coins', '#8FD0FF', small, v => t('Каждая дешевле {0}, а вместе уже {1}.', tenge(SMALL), tenge(v)));
  const often = [...places.values()].filter(x => x.length >= 3).sort((a, b) => b.length - a.length);
  add('often', t('Частые места'), 'repeat', '#FF9E6B', often.flat(), () => t('Чаще всего вы возвращаетесь сюда: {0}, {1} {2}.', show(often[0][0].title), often[0].length, plural(often[0].length, 'раз', 'раза', 'раз')));
  // Без прошлого сравнивать не с чем: тогда впервые было бы всё
  const known = new Set(all.filter(o => o.date < first).map(o => ruleKey(o.title)));
  if (known.size >= 5) { const n = [...places].filter(([k]) => !known.has(k)); add('fresh', t('Впервые'), 'ai', '#C9A6FF', n.flatMap(x => x[1]), v => t('Раньше вы здесь не платили. Новых мест: {0}, на {1}.', n.length, tenge(v))); }
  add('people', t('Людям'), 'users', '#FF8FB1', out.filter(isPerson), v => t('Переводы людям: {0} на {1}.', out.filter(isPerson).length, tenge(v)));
  const dark = pending(list, rules).flatMap(u => u.ops);
  add('dark', t('Непонятные'), 'bulb', '#A9B3CF', dark, () => t('Tiyn не знает, за что это. Ответьте один раз, и он запомнит.'));
  add('in', t('Пришло'), 'download', '#5CA8FF', list.filter(o => o.kind === 'in'), v => t('Всего получено {0}.', tenge(v)));
  return res;
}
