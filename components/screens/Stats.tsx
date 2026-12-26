'use client';
import { useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Blank, go, Icon, openOps, Roll, Seg, Stars, Top, useMoney, Way } from '../ui';
import { Range } from '../Range';
import { River } from '../River';
import { addDays, addMonths, dayMonth, daysBetween, daysIn, monthLabel, monthOf, monthShort, span, weekday, weekStart } from '../../lib/dates';
import { between, biggest, byCat, bySource, counted, delta, inMonth, sum } from '../../lib/stats';
import { buckets } from '../../lib/range';
import { lastMonth } from '../../lib/insights';
import { cat, SOURCES } from '../../lib/categories';
import { num } from '../../lib/format';
import { show, versus } from '../../lib/report';
import { t } from '../../lib/i18n';

type P = 'week' | 'month' | 'year';
const monthsBetween = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
export function Stats() {
  const { now } = useStore();
  const { ops: all, profile } = useData();
  const money = useMoney();
  const ops = useMemo(() => counted(all), [all]), last = lastMonth(ops, now);
  // Открываем тот период, где есть данные, а не пустое начало месяца
  const start = (x: P) => { const d = ops.reduce((a, o) => (o.date > a && o.date <= now ? o.date : a), '') || now; return x === 'month' ? monthsBetween(last, now) : x === 'week' ? daysBetween(weekStart(d), weekStart(now)) / 7 : Number(now.slice(0, 4)) - Number(d.slice(0, 4)); };
  const [p, setP] = useState<P>('month');
  const [at, setAt] = useState(() => start('month')); // сколько периодов назад
  const [full, setFull] = useState(false), [sel, setSel] = useState<number | null>(null);
  const first = ops.reduce((a, o) => (o.date < a ? o.date : a), now);

  // Отрезки панорамы: дни недели или месяца, месяцы года
  let from: string, to: string, label: string, keys: { key: string; label: string; name: string }[], past: { n: string; full: string; v: number; on: boolean; pick: () => void }[];
  const old = (n: number, name: (back: number) => { n: string; full: string; a: string; b: string }) => {
    const end = Math.max(0, at - n + 1);
    return Array.from({ length: n }, (_, i) => { const back = end + n - 1 - i, x = name(back); return { n: x.n, full: x.full, v: sum(between(ops, x.a, x.b)), on: back === at, pick: () => move(back) }; });
  };
  const move = (n: number) => { setAt(Math.max(0, n)); setFull(false); setSel(null); };
  if (p === 'week') {
    from = addDays(weekStart(now), -7 * at); to = addDays(from, 6); label = span(from, to);
    keys = Array.from({ length: 7 }, (_, i) => { const d = addDays(from, i); return { key: d, label: weekday(d), name: dayMonth(d) }; });
    past = old(6, back => { const a = addDays(weekStart(now), -7 * back), b = addDays(a, 6); return { n: `${Number(a.slice(8))}.${a.slice(5, 7)}`, full: span(a, b), a, b }; });
  } else if (p === 'month') {
    const m = addMonths(monthOf(now), -at);
    from = m + '-01'; to = `${m}-${daysIn(m)}`; label = monthLabel(m);
    keys = Array.from({ length: daysIn(m) }, (_, i) => { const d = addDays(from, i); return { key: d, label: String(i + 1), name: dayMonth(d) }; });
    past = old(6, back => { const x = addMonths(monthOf(now), -back); return { n: monthShort(x), full: monthLabel(x), a: x + '-01', b: x + '-31' }; });
  } else {
    const y = Number(now.slice(0, 4)) - at, count = Math.min(5, Number(now.slice(0, 4)) - Number(first.slice(0, 4)) + 1);
    from = `${y}-01-01`; to = `${y}-12-31`; label = String(y);
    keys = Array.from({ length: 12 }, (_, i) => { const x = `${y}-${String(i + 1).padStart(2, '0')}`; return { key: x, label: monthShort(x), name: monthLabel(x) }; });
    past = old(count, back => { const x = String(Number(now.slice(0, 4)) - back); return { n: x, full: x, a: x + '-01-01', b: x + '-12-31' }; });
  }
  const list = useMemo(() => between(ops, from, to), [ops, from, to]), total = sum(list), income = sum(list, 'in');
  const data = useMemo(() => buckets(list, keys), [list, from, p]);
  const peak = data.reduce((b, x, i) => (x.total > data[b].total ? i : b), 0), day = sel ?? peak, one = data[day];
  const cats = useMemo(() => byCat(list), [list]), few = !full && cats.length > 7;
  const shown = useMemo(() => (few ? [...cats.slice(0, 6), ['others', cats.slice(6).reduce((s, x) => s + x[1], 0)] as [string, number]] : cats), [cats, few]);
  const end = to < now ? to : now, begin = from > first ? from : first, days = Math.max(1, daysBetween(begin, end) + 1);
  const big = biggest(list), src = bySource(list), d = p === 'month' ? delta(all, monthOf(from), now) : null;
  const live = past.filter(x => x.v), mid = live.length ? live.reduce((s, x) => s + x.v, 0) / live.length : 0, max = Math.max(1, ...past.map(b => b.v));
  const short = (v: number) => (profile.hideSums || !v ? '' : v < 9950 ? (v / 1000).toFixed(1).replace('.', ',').replace(',0', '') : num(v / 1000));
  const ticks = p === 'month' ? [0, 4, 9, 14, 19, 24, data.length - 1] : data.map((_, i) => i);
  const open = () => { if (p === 'year') { const m = one.key; setP('month'); setAt(monthsBetween(m, now)); setFull(false); setSel(null); window.scrollTo({ top: 0, behavior: 'smooth' }); } else openOps({ day: one.key }); };
  const pay = (['kaspi', 'halyk', 'cash'] as const).filter(s => src[s] > 0);

  return (
    <div className="page atlas">
      <section className={total ? 'dawn' : 'dawn bare'}><Stars />
        <Top title={t('Аналитика')} />
        <Seg label={t('Период')} value={p} onPick={v => { setP(v); setAt(start(v)); setFull(false); setSel(null); }} items={[['week', t('Неделя')], ['month', t('Месяц')], ['year', t('Год')]]} />
        <div className="dawnhead"><div className="months"><button className="ico" disabled={from <= first} onClick={() => move(at + 1)} aria-label={t('Предыдущий период')}><Icon n="left" s={18} /></button><b aria-live="polite">{label}</b><button className="ico" disabled={!at} onClick={() => move(at - 1)} aria-label={t('Следующий период')}><Icon n="right" s={18} /></button></div>
          <strong><span className="sr">{t('Потрачено')}: </span><Roll to={total} /></strong>
          {total > 0 && <p>{d ? versus(d) : t('В среднем {0} в день', money(total / days))}</p>}</div>
        {total > 0 && <Range key={p + from} data={data} at={day} onPick={setSel} ticks={ticks} label={t('Траты по дням, горная панорама')} value={`${one.name}: ${money(one.total)}`} />}
      </section>
      {!total ? <Blank icon="bars" title={t('Расходов за этот период нет')} text={t('Выберите другой период или загрузите выписку.')}><button className="btn" onClick={() => go('upload')}>{t('Загрузить выписки')}</button></Blank> : <>
        <button className="summit" onClick={open} disabled={!one.total}>
          <span className="row"><span><small>{day === peak ? (p === 'year' ? t('Самый дорогой месяц') : t('Самый дорогой день')) : one.total ? t('Потрачено') : t('Без трат')}</small><b>{one.name}</b></span><strong>{money(one.total)}</strong></span>
          <span className="mix">{one.cats.slice(0, 3).map(([c, v]) => <span key={c} style={{ '--c': cat(c).color } as React.CSSProperties}><i />{t(cat(c).name)} <em>{money(v)}</em></span>)}{one.cats.length > 3 && <span>{t('и ещё {0}', one.cats.length - 3)}</span>}</span>
        </button>
        <p className="legend">{t('Одна горная гряда показывает одну категорию. Чем выше вершина, тем больше потрачено. Проведите по горам, и солнце встанет над нужным днём.')}</p>
        <div className="folio">
          <section className="flowbox"><h2>{t('Куда утекли деньги')}</h2>
            <p className="sub">{income > 0 ? income >= total ? t('Пришло {0}, ушло {1}.', money(income), money(total)) : t('Пришло {0}, ушло {1}. Это на {2} больше дохода.', money(income), money(total), money(total - income)) : t('Ушло {0}. Доходов за этот период в выписках нет.', money(total))}</p>
            <River key={p + from} cats={shown} income={income} total={total} rest={cats.length - 6} onPick={c => (c === 'others' ? setFull(true) : c === 'family' || c === 'work' ? go(c) : openOps(p === 'month' ? { cat: c, month: monthOf(from) } : { cat: c, from, to }))} /></section>
          <div className="marg">
            {past.length > 1 && <section><div className="row"><h2>{p === 'week' ? t('По неделям') : p === 'month' ? t('По месяцам') : t('По годам')}</h2><small>{t('тыс. ₸')}</small></div>{live.length > 1 && <p className="sub">{t('В среднем {0}.', money(Math.round(mid / 100) * 100))}</p>}
              <div className="skyline">{past.map((b, i) => <button key={b.full} className={b.on ? 'on' : ''} onClick={b.pick} aria-pressed={b.on} aria-label={`${b.full}: ${money(b.v)}`}><small>{short(b.v)}</small><i style={{ '--k': i, height: b.v ? Math.max(4, (b.v / max) * 130) : 2 } as React.CSSProperties} /><span>{b.n}</span></button>)}</div></section>}
            <section><h2>{t('Коротко')}</h2>
              <dl className="ledger">
                <div><dt>{t('В среднем в день')}</dt><dd>{money(total / days)}</dd></div>
                <div><dt>{t('Операций')}</dt><dd>{list.length}</dd></div>
                <div className="tolink"><dt><a href={'#edit-' + big!.id}>{t('Самая крупная трата')}</a><small>{show(big!.title)}, {dayMonth(big!.date)}</small></dt><dd>{money(big!.amount)}</dd></div>
                <div className="pay"><dt>{t('Чем платили')}</dt><dd><span className="payline" aria-hidden="true">{pay.map(s => <i key={s} className={s} style={{ flexGrow: src[s] / total }} />)}</span>{pay.map(s => <span key={s} className="payname"><i className={s} />{t(SOURCES[s])} <em>{Math.max(1, Math.round((src[s] / total) * 100))}%</em></span>)}</dd></div>
              </dl></section>
            {p === 'month' && <Way main to={'report-' + monthOf(from)} icon="magic" title={t('Полный разбор месяца')} hint={t('Главное, нетипичные траты и где сэкономить')} />}
          </div>
        </div></>}
    </div>
  );
}
