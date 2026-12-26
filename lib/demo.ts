import type { Op, Limits, Source } from './types.ts';
import { addDays, addMonths, monthOf, parse } from './dates.ts';

/** Выдуманные операции за 4 месяца до сегодняшнего дня. Один и тот же день даёт один и тот же набор. */
export function demoOps(now: string): Op[] {
  let seed = 20260;
  const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const between = (a: number, b: number, step = 10) => Math.round((a + rnd() * (b - a)) / step) * step;
  const ops: Op[] = [];
  const add = (date: string, title: string, cat: string, source: Source, amount: number, kind: 'out' | 'in' = 'out', note = '') => {
    if (date <= now) ops.push({ id: `demo-${ops.length}`, kind, title, amount, cat, source, date, note, excluded: false, createdAt: parse(date).getTime() + ops.length, demo: true });
  };
  const start = addMonths(monthOf(now), -4) + '-01';
  for (let d = start; d <= now; d = addDays(d, 1)) {
    const wd = parse(d).getDay(), day = Number(d.slice(8));
    const work = wd > 0 && wd < 6;
    if (day === 1) add(d, 'Домашний интернет', 'phone', 'kaspi', 7900);
    if (day === 3) add(d, 'Beeline', 'phone', 'halyk', monthOf(d) < addMonths(monthOf(now), -1) ? 3490 : 3990);
    if (day === 12) add(d, 'Netflix', 'subs', 'halyk', 4490);
    if (day === 15) add(d, 'Снятие наличных', 'withdraw', 'kaspi', 50000);
    if (day === 7) add(d, 'Комиссия за перевод', 'fee', 'kaspi', 200);
    if (day === 5) add(d, 'Перевод: Мама', 'family', 'kaspi', 30000);
    if (day === 9) add(d, 'Коворкинг', 'work', 'kaspi', 15000);
    if (day === 19) add(d, 'Садака', 'charity', 'kaspi', 3000);
    if (day === 20) add(d, 'Ресторан Navat', 'rest', 'kaspi', 18500);
    if (day === 10) add(d, 'Зарплата', 'salary', 'halyk', 450000, 'in');
    if (day === 22) add(d, 'Подработка', 'side', 'kaspi', between(20000, 40000, 1000), 'in');
    if (work && rnd() < 0.62) add(d, 'Обед', 'cafe', 'kaspi', between(1800, 3200));
    if (work && rnd() < 0.35) add(d, 'Кофейня', 'cafe', rnd() < 0.5 ? 'cash' : 'kaspi', between(900, 1700, 50));
    if (rnd() < 0.3) add(d, 'Magnum', 'food', 'kaspi', between(3500, 13500));
    if (rnd() < 0.16) add(d, 'Small', 'food', 'cash', between(1500, 5200));
    if (rnd() < 0.3) add(d, 'Яндекс Go', 'transport', 'kaspi', between(900, 2600));
    if (rnd() < 0.12) add(d, 'Такси', 'transport', 'cash', between(1000, 2000, 100));
    if (wd === 0 && rnd() < 0.7) add(d, 'Зелёный базар', 'market', 'cash', between(4000, 9000, 100));
    if (rnd() < 0.05) add(d, 'Аптека', 'health', 'halyk', between(1500, 7500));
    if (wd === 5 && rnd() < 0.5) add(d, 'Перевод: Ержан К.', 'transfer', 'kaspi', between(3000, 8000, 500));
    if (day === 17 && monthOf(d) === addMonths(monthOf(now), -1)) { add(d, 'Перевод: Дамир А.', 'debt', 'kaspi', 25000); add(d, 'Перевод: Алия С.', 'gift', 'kaspi', 30000, 'out', 'Свадьба'); }
    if (wd === 6 && rnd() < 0.35) add(d, 'Кино', 'fun', 'halyk', between(2500, 5500, 100));
    if (rnd() < 0.02) add(d, 'Одежда', 'shop', 'kaspi', between(12000, 32000, 100));
  }
  return ops;
}
export const demoLimits: Limits = { total: 300000, cats: { food: 100000, cafe: 60000, transport: 40000, fun: 20000, phone: 12000 } };
export const sameLimits = (l: Limits) => JSON.stringify(l) === JSON.stringify(demoLimits);
