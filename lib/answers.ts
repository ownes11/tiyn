import type { Op } from './types.ts';
import { addMonths, monthOf, daysIn, dayMonth, MONTHS_GEN } from './dates.ts';
import { cat } from './categories.ts';
import { byCat, counted, delta, groupTitles, inMonth, sum } from './stats.ts';
import { plural, tenge } from './format.ts';

export interface Answer { text: string; rows: [string, string, string][]; note?: string }

/** Готовые вопросы. Ответы считаются по операциям обычным кодом, ИИ здесь не участвует. */
export const QUESTIONS: { id: string; q: string; run: (ops: Op[], now: string) => Answer }[] = [
  {
    id: 'top', q: 'На что уходит больше всего?',
    run(all, now) {
      const ops = inMonth(counted(all), monthOf(now)), total = sum(ops);
      if (!total) return { text: 'в этом месяце пока нет расходов.', rows: [] };
      return {
        text: `в этом месяце вы потратили ${tenge(total)}. Больше всего ушло сюда:`,
        rows: byCat(ops).slice(0, 4).map(([c, v]) => [cat(c).name, `${Math.round((v / total) * 100)}% расходов`, tenge(v)]),
      };
    },
  },
  {
    id: 'people', q: 'Кому я чаще всего перевожу?',
    run(all, now) {
      const from = addMonths(monthOf(now), -2) + '-01';
      const g = groupTitles(all.filter(o => o.cat === 'transfer' && o.date >= from && o.date <= now)).sort((a, b) => b.count - a.count || b.total - a.total);
      if (!g.length) return { text: 'за три последних месяца переводов не нашлось.', rows: [] };
      return { text: `с ${dayMonth(from)} чаще всего вы переводили сюда:`, rows: g.slice(0, 4).map(x => [x.title.replace(/^Перевод:\s*/, ''), `${x.count} ${plural(x.count, 'перевод', 'перевода', 'переводов')}`, tenge(x.total)]) };
    },
  },
  {
    id: 'grow', q: 'Что выросло с прошлого месяца?',
    run(all, now) {
      const ops = counted(all), m = monthOf(now), d = delta(all, m, now);
      if (!d.was) return { text: 'пока не с чем сравнить: за прошлый месяц расходов нет.', rows: [] };
      const prev = Object.fromEntries(byCat(inMonth(ops, d.prev).filter(o => Number(o.date.slice(8)) <= d.day)));
      const up = byCat(inMonth(ops, m)).map(([c, v]) => [c, v, prev[c] ?? 0] as const).filter(x => x[1] > x[2]).sort((a, b) => b[1] - b[2] - (a[1] - a[2])).slice(0, 3);
      const span = `1–${d.day} ${MONTHS_GEN[Number(d.prev.slice(5)) - 1]}`;
      if (!up.length) return { text: `ни одна категория не выросла по сравнению с ${span}.`, rows: [] };
      return { text: `сильнее всего по сравнению с ${span} выросли:`, rows: up.map(([c, v, w]) => [cat(c).name, w ? `было ${tenge(w)}` : 'раньше не было', '+' + tenge(v - w)]) };
    },
  },
  {
    id: 'often', q: 'Где я плачу чаще всего?',
    run(all, now) {
      const g = groupTitles(inMonth(counted(all), monthOf(now))).sort((a, b) => b.count - a.count || b.total - a.total).slice(0, 4);
      if (!g.length) return { text: 'в этом месяце пока нет расходов.', rows: [] };
      return { text: 'в этом месяце чаще всего вы платили здесь:', rows: g.map(x => [x.title, `${x.count} ${plural(x.count, 'раз', 'раза', 'раз')}, в среднем ${tenge(x.total / x.count)}`, tenge(x.total)]) };
    },
  },
  {
    id: 'end', q: 'Сколько потрачу к концу месяца?',
    run(all, now) {
      const m = monthOf(now), day = Number(now.slice(8)), spent = sum(inMonth(counted(all), m));
      if (!spent) return { text: 'в этом месяце пока нет расходов, прогноз не построить.', rows: [] };
      const f = (spent / day) * daysIn(m);
      return {
        text: `при таком же темпе месяц закончится примерно на ${tenge(Math.round(f / 1000) * 1000)}.`,
        rows: [['Уже потрачено', `за ${day} ${plural(day, 'день', 'дня', 'дней')}`, tenge(spent)], ['В среднем в день', '', tenge(spent / day)]],
        note: day < 7 ? 'Прошло мало дней, поэтому прогноз грубый.' : 'Прогноз простой: средняя трата в день, умноженная на число дней.',
      };
    },
  },
];
