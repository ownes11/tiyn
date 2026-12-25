'use client';
import { useState } from 'react';
import { useData, useStore } from '../store';
import { go, Icon, Seg, useMoney, Way } from '../ui';
import { addDays, addMonths, dayMonth, daysIn, monthLabel, monthOf, monthShort, weekday, weekStart } from '../../lib/dates';
import { between, biggest, byCat, bySource, counted, delta, inMonth, sum, topDay } from '../../lib/stats';
import { cat } from '../../lib/categories';
import { num } from '../../lib/format';
import { show } from '../../lib/report';
import { t } from '../../lib/i18n';

type P = 'week' | 'month' | 'year';
export function Stats() {
  const { now } = useStore();
  const { ops: all, profile } = useData();
  const money = useMoney();
  const [p, setP] = useState<P>('month');
  const [at, setAt] = useState(0); // сколько периодов назад
  const ops = counted(all);
  const first = ops.reduce((a, o) => (o.date < a ? o.date : a), now);

  let from: string, to: string, label: string, bars: { n: string; full: string; v: number; on: boolean; pick?: () => void }[];
  if (p === 'week') {
    from = addDays(weekStart(now), -7 * at); to = addDays(from, 6);
    label = `${dayMonth(from)} – ${dayMonth(to)}`;
    bars = Array.from({ length: 7 }, (_, i) => { const d = addDays(from, i); return { n: weekday(d), full: dayMonth(d), v: sum(between(ops, d, d)), on: d === now }; });
  } else if (p === 'month') {
    const m = addMonths(monthOf(now), -at);
    from = m + '-01'; to = `${m}-${daysIn(m)}`; label = monthLabel(m);
    const end = Math.max(0, at - 5);
    bars = Array.from({ length: 6 }, (_, i) => { const back = end + 5 - i, x = addMonths(monthOf(now), -back); return { n: monthShort(x), full: monthLabel(x), v: sum(inMonth(ops, x)), on: x === m, pick: () => setAt(back) }; });
  } else {
    const y = Number(now.slice(0, 4)) - at;
    from = `${y}-01-01`; to = `${y}-12-31`; label = String(y);
    bars = Array.from({ length: 12 }, (_, i) => { const x = `${y}-${String(i + 1).padStart(2, '0')}`; return { n: monthShort(x).charAt(0), full: monthLabel(x), v: sum(inMonth(ops, x)), on: x === monthOf(now) }; });
  }
  const list = between(ops, from, to), total = sum(list), income = sum(list, 'in');
  const cats = byCat(list), top = cats.length > 7 ? cats.slice(0, 6) : cats, rest = total - top.reduce((s, x) => s + x[1], 0);
  const parts = [...top.map(([c, v]) => ({ n: t(cat(c).name), color: cat(c).color, v })), ...(rest > 0 ? [{ n: t('Остальное'), color: '#AEBCCA', v: rest }] : [])];
  let acc = 0;
  const stops = parts.map(x => { const a = acc; acc += (x.v / total) * 100; return `${x.color} ${a}% ${acc}%`; }).join(', ');
  const max = Math.max(1, ...bars.map(b => b.v));
  const end = to < now ? to : now, begin = from > first ? from : first;
  const days = Math.max(1, Math.round((Date.parse(end) - Date.parse(begin)) / 864e5) + 1);
  const td = topDay(list), big = biggest(list), src = bySource(list), cardPct = total ? Math.round(((src.kaspi + src.halyk) / total) * 100) : 0;
  const d = p === 'month' ? delta(all, monthOf(from), now) : null;
  const pctOf = (v: number) => { const x = (v / total) * 100; return x > 0 && x < 1 ? '<1%' : Math.round(x) + '%'; };
  const step = (n: number) => setAt(Math.max(0, at + n));

  return (
    <div className="page">
      <h1>{t('Аналитика')}</h1>
      <Seg label={t('Период')} value={p} onPick={v => { setP(v); setAt(0); }} items={[['week', t('Неделя')], ['month', t('Месяц')], ['year', t('Год')]]} />
      <div className="period"><button className="ico" disabled={from <= first} onClick={() => step(1)} aria-label={t('Предыдущий период')}><Icon n="left" s={20} /></button><b aria-live="polite">{label}</b><button className="ico" disabled={!at} onClick={() => step(-1)} aria-label={t('Следующий период')}><Icon n="right" s={20} /></button></div>

      {!total ? <div className="card center"><b>{t('Расходов за этот период нет')}</b><p className="muted">{t('Выберите другой период или загрузите выписку.')}</p><button className="btn" onClick={() => go('upload')}>{t('Загрузить выписки')}</button></div> : <>
        <section className="card">
          <h2>{t('По категориям')}</h2>
          <div className="donutrow">
            <div className="donut" style={{ background: `conic-gradient(${stops})` }}><div><small>{t('Всего')}</small><b>{money(total)}</b></div></div>
            <ul className="legend">{parts.map(x => <li key={x.n}><i style={{ background: x.color }} /><span>{x.n}</span><b>{pctOf(x.v)}</b></li>)}</ul>
          </div>
        </section>
        {p === 'month' && <Way to={'report-' + monthOf(from)} icon="chart" title={t('Полный разбор месяца')} hint={t('Категории, места, люди, дни и советы')} />}
        <div className="two">
          <div className="card tile"><small>{t('В среднем в день')}</small><b>{money(total / days)}</b></div>
          <div className="card tile"><small>{t('Самый дорогой день')}</small><b>{money(td![1])}</b><small>{dayMonth(td![0])}</small></div>
          <a className="card tile" href={'#edit-' + big!.id}><small>{t('Самая крупная трата')}</small><b>{money(big!.amount)}</b><small>{show(big!.title)}, {dayMonth(big!.date)}</small></a>
          {d ? <div className="card tile"><small>{d.partial ? t('К тем же числам прошлого месяца') : t('К прошлому месяцу')}</small><b>{d.pct === null ? t('Нет данных') : (d.pct > 0 ? '+' : d.pct < 0 ? '−' : '') + Math.abs(d.pct) + '%'}</b>{d.pct !== null && <small>{t('было {0}', money(d.was))}</small>}</div>
            : <div className="card tile"><small>{t('Операций')}</small><b>{list.length}</b></div>}
        </div>
      </>}

      <section className="card">
        <div className="row"><h2>{p === 'week' ? t('По дням') : t('По месяцам')}</h2><small>{t('тыс. ₸')}</small></div>
        <div className="bars">{bars.map((b, i) => {
          const v = profile.hideSums ? '' : !b.v ? '' : b.v < 9950 ? (b.v / 1000).toFixed(1).replace('.', ',').replace(',0', '') : num(b.v / 1000);
          const inner = <><small>{v}</small><i style={{ height: b.v ? Math.max(4, (b.v / max) * 96) : 2 }} className={b.on ? 'on' : ''} /><span>{b.n}</span></>;
          const title = `${b.full}: ${money(b.v)}`;
          return b.pick ? <button key={i} onClick={b.pick} aria-label={title} aria-pressed={b.on}>{inner}</button> : <div key={i} role="img" aria-label={title}>{inner}</div>;
        })}</div>
      </section>

      {(total > 0 || income > 0) && <section className="card stack">
        <h2>{t('Доходы и расходы')}</h2>
        <dl className="lines"><div><dt>{t('Доход')}</dt><dd className="in">{money(income)}</dd></div><div><dt>{t('Расход')}</dt><dd>{money(total)}</dd></div><div><dt>{income >= total ? t('Осталось') : t('Потрачено сверх дохода')}</dt><dd>{money(Math.abs(income - total))}</dd></div></dl>
        {total > 0 && <><div className="split light" aria-hidden="true"><i style={{ flexGrow: cardPct }} /><i className="y" style={{ flexGrow: 100 - cardPct }} /></div>
          <div className="row"><small>{t('Карты')} {cardPct}%</small><small>{t('Наличные')} {100 - cardPct}%</small></div></>}
      </section>}
    </div>
  );
}
