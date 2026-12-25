import type { Op } from './types.ts';
import { addMonths, monthOf, daysIn, dayMonth, monthGen } from './dates.ts';
import { cat, personOf } from './categories.ts';
import { byCat, counted, delta, groupTitles, inMonth, sum } from './stats.ts';
import { plural, tenge } from './format.ts';
import { show } from './report.ts';
import { t } from './i18n.ts';

export interface Answer { text: string; rows: [string, string, string][]; note?: string }

/** Готовые вопросы. Ответы считаются по операциям обычным кодом, ИИ здесь не участвует. */
export const QUESTIONS: { id: string; q: string; run: (ops: Op[], now: string) => Answer }[] = [
  {
    id: 'top', q: 'На что уходит больше всего?',
    run(all, now) {
      const ops = inMonth(counted(all), monthOf(now)), total = sum(ops);
      if (!total) return { text: t(t('в этом месяце пока нет расходов.')), rows: [] };
      return {
        text: t('в этом месяце вы потратили {0}. Больше всего ушло сюда:', tenge(total)),
        rows: byCat(ops).slice(0, 4).map(([c, v]) => [t(cat(c).name), t('{0}% расходов', Math.round((v / total) * 100)), tenge(v)]),
      };
    },
  },
  {
    id: 'people', q: 'Кому я чаще всего перевожу?',
    run(all, now) {
      const from = addMonths(monthOf(now), -2) + '-01';
      const g = groupTitles(all.filter(o => /^Перевод: (?!карта )/.test(o.title) && !o.own && !o.excluded && o.date >= from && o.date <= now)).sort((a, b) => b.count - a.count || b.total - a.total);
      if (!g.length) return { text: t('за три последних месяца переводов не нашлось.'), rows: [] };
      return { text: t('с {0} чаще всего вы переводили сюда:', dayMonth(from)), rows: g.slice(0, 4).map(x => [personOf(x), `${x.count} ${plural(x.count, 'перевод', 'перевода', 'переводов')}`, tenge(x.total)]) };
    },
  },
  {
    id: 'grow', q: 'Что выросло с прошлого месяца?',
    run(all, now) {
      const ops = counted(all), m = monthOf(now), d = delta(all, m, now);
      if (!d.was) return { text: t('пока не с чем сравнить: за прошлый месяц расходов нет.'), rows: [] };
      const prev = Object.fromEntries(byCat(inMonth(ops, d.prev).filter(o => Number(o.date.slice(8)) <= d.day)));
      const up = byCat(inMonth(ops, m)).map(([c, v]) => [c, v, prev[c] ?? 0] as const).filter(x => x[1] > x[2]).sort((a, b) => b[1] - b[2] - (a[1] - a[2])).slice(0, 3);
      const span = `1–${d.day} ${monthGen(d.prev)}`;
      if (!up.length) return { text: t('ни одна категория не выросла: сравнили с {0}.', span), rows: [] };
      return { text: t('сильнее всего выросли, если сравнить с {0}:', span), rows: up.map(([c, v, w]) => [t(cat(c).name), w ? t('было {0}', tenge(w)) : t('раньше не было'), '+' + tenge(v - w)]) };
    },
  },
  {
    id: 'often', q: 'Где я плачу чаще всего?',
    run(all, now) {
      const g = groupTitles(inMonth(counted(all), monthOf(now))).sort((a, b) => b.count - a.count || b.total - a.total).slice(0, 4);
      if (!g.length) return { text: t(t('в этом месяце пока нет расходов.')), rows: [] };
      return { text: t('в этом месяце чаще всего вы платили здесь:'), rows: g.map(x => [show(x.title), `${x.count} ${plural(x.count, 'раз', 'раза', 'раз')}, ${t('в среднем {0}', tenge(x.total / x.count))}`, tenge(x.total)]) };
    },
  },
  {
    id: 'end', q: 'Сколько потрачу к концу месяца?',
    run(all, now) {
      const m = monthOf(now), day = Number(now.slice(8)), spent = sum(inMonth(counted(all), m));
      if (!spent) return { text: t('в этом месяце пока нет расходов, прогноз не построить.'), rows: [] };
      const f = (spent / day) * daysIn(m);
      return {
        text: t('при таком же темпе за месяц выйдет примерно {0}.', tenge(Math.round(f / 1000) * 1000)),
        rows: [[t('Уже потрачено'), `${day} ${plural(day, 'день', 'дня', 'дней')}`, tenge(spent)], [t('В среднем в день'), '', tenge(spent / day)]],
        note: day < 7 ? t('Прошло мало дней, поэтому прогноз грубый.') : t('Прогноз простой: средняя трата в день, умноженная на число дней.'),
      };
    },
  },
];
