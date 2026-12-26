'use client';
import { useState } from 'react';
import { useData, useStore } from '../store';
import { Blank, CatIcon, go, Icon, openOps, Rank, Ring, Roll, Seg, Top, useMoney, Way } from '../ui';
import { addDays, addMonths, dayMonth, daysBetween, daysIn, monthLabel, monthOf, monthShort, weekday, weekStart } from '../../lib/dates';
import { between, biggest, byCat, bySource, counted, delta, inMonth, sum, topDay } from '../../lib/stats';
import { lastMonth } from '../../lib/insights';
import { cat } from '../../lib/categories';
import { num } from '../../lib/format';
import { show } from '../../lib/report';
import { t } from '../../lib/i18n';

type P = 'week' | 'month' | 'year';
const monthsBetween = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
export function Stats() {
  const { now } = useStore();
  const { ops: all, profile } = useData();
  const money = useMoney();
  const ops = counted(all), last = lastMonth(ops, now);
  // Открываем тот период, где есть данные, а не пустое начало месяца
  const start = (x: P) => { const d = ops.reduce((a, o) => (o.date > a && o.date <= now ? o.date : a), '') || now; return x === 'month' ? monthsBetween(last, now) : x === 'week' ? daysBetween(weekStart(d), weekStart(now)) / 7 : Number(now.slice(0, 4)) - Number(d.slice(0, 4)); };
  const [p, setP] = useState<P>('month');
  const [at, setAt] = useState(() => start('month')); // сколько периодов назад
  const [full, setFull] = useState(false);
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
  const cats = byCat(list), shown = full ? cats : cats.slice(0, 6);
  const max = Math.max(1, ...bars.map(b => b.v)), top = Math.max(1, total, income);
  const end = to < now ? to : now, begin = from > first ? from : first;
  const days = Math.max(1, daysBetween(begin, end) + 1);
  const td = topDay(list), big = biggest(list), src = bySource(list), cardPct = total ? Math.round(((src.kaspi + src.halyk) / total) * 100) : 0;
  const d = p === 'month' ? delta(all, monthOf(from), now) : null;
  const pctOf = (v: number) => { const x = (v / total) * 100; return x > 0 && x < 1 ? '<1%' : Math.round(x) + '%'; };
  const step = (n: number) => { setAt(Math.max(0, at + n)); setFull(false); };

  return (
    <div className="page wide">
      <Top title={t('Аналитика')} />
      <Seg label={t('Период')} value={p} onPick={v => { setP(v); setAt(start(v)); setFull(false); }} items={[['week', t('Неделя')], ['month', t('Месяц')], ['year', t('Год')]]} />
      <div className="period"><button className="ico" disabled={from <= first} onClick={() => step(1)} aria-label={t('Предыдущий период')}><Icon n="left" s={18} /></button><b aria-live="polite">{label}</b><button className="ico" disabled={!at} onClick={() => step(-1)} aria-label={t('Следующий период')}><Icon n="right" s={18} /></button></div>
      <div className="cols"><div>
        <section className="card">
          <div className="row"><span><small>{t('Потрачено')}</small><b className="huge"><Roll to={total} /></b></span><small>{t('тыс. ₸')}</small></div>
          <div className="bars">{bars.map((b, i) => {
            const v = profile.hideSums ? '' : !b.v ? '' : b.v < 9950 ? (b.v / 1000).toFixed(1).replace('.', ',').replace(',0', '') : num(b.v / 1000);
            const inner = <><small>{v}</small><i style={{ '--k': i, height: b.v ? Math.max(4, (b.v / max) * 96) : 2 } as React.CSSProperties} /><span>{b.n}</span></>;
            const title = `${b.full}: ${money(b.v)}`, cls = b.on ? 'on' : '';
            return b.pick ? <button key={i} className={cls} onClick={b.pick} aria-label={title} aria-pressed={b.on}>{inner}</button> : <div key={i} className={cls} role="img" aria-label={title}>{inner}</div>;
          })}</div>
        </section>
        {!total ? <Blank icon="bars" title={t('Расходов за этот период нет')} text={t('Выберите другой период или загрузите выписку.')}><button className="btn" onClick={() => go('upload')}>{t('Загрузить выписки')}</button></Blank>
          : <section className="card"><h2>{t('По категориям')}</h2>
            <Ring key={from} label={t('По категориям')} total={total} parts={[...cats.slice(0, 5).map(([id, v]) => ({ id: id as string, name: t(cat(id).name), v })), ...(cats.length > 5 ? [{ id: 'rest', name: t('Остальное'), v: cats.slice(5).reduce((s, x) => s + x[1], 0) }] : [])]} />
            {shown.map(([c, v]) => <Rank key={c} id={c} title={t(cat(c).name)} sum={money(v)} part={v / cats[0][1]} hint={pctOf(v)} onClick={() => openOps(p === 'month' ? { cat: c, month: monthOf(from) } : { cat: c })} />)}
            {cats.length > shown.length && <button className="textbtn" onClick={() => setFull(true)}>{t('Показать ещё: {0}', cats.length - shown.length)}</button>}</section>}
      </div><div>
        {total > 0 && <div className="two">{([['family', 'Семья'], ['work', 'Работа']] as const).map(([id, name]) => <a key={id} className="card tile sect" href={'#' + id}><CatIcon id={id} s={34} /><span><small>{t(name)}</small><b>{money(cats.find(c => c[0] === id)?.[1] ?? 0)}</b></span></a>)}</div>}
        {total > 0 && p === 'month' && <Way main to={'report-' + monthOf(from)} icon="magic" title={t('Полный разбор месяца')} hint={t('Главное, нетипичные траты и где сэкономить')} />}
        {(total > 0 || income > 0) && <section className="card stack">
          <h2>{t('Доходы и расходы')}</h2>
          {([[t('Доход'), income, 'var(--sky-2)'], [t('Расход'), total, 'var(--sun-2)']] as const).map(([n, v, c]) => <div key={n}><div className="row"><small>{n}</small><b>{money(v)}</b></div><span className="track tall"><i style={{ width: (v / top) * 100 + '%', background: c }} /></span></div>)}
          <div className="row"><small>{income >= total ? t('Осталось') : t('Больше дохода на')}</small><b className={income >= total ? 'in' : 'err'}>{money(Math.abs(income - total))}</b></div>
          {total > 0 && <div className="row"><small>{t('Картами {0}%, наличными {1}%', cardPct, 100 - cardPct)}</small></div>}
        </section>}
        {total > 0 && <div className="two">
          <div className="card tile"><small>{t('В среднем в день')}</small><b>{money(total / days)}</b></div>
          {d ? <div className="card tile"><small>{d.partial ? t('К тем же числам прошлого месяца') : t('К прошлому месяцу')}</small><b className={!d.pct ? '' : d.pct > 0 ? 'err' : 'in'}>{d.pct === null ? t('Нет данных') : (d.pct > 0 ? '+' : d.pct < 0 ? '−' : '') + Math.abs(d.pct) + '%'}</b></div>
            : <div className="card tile"><small>{t('Операций')}</small><b>{list.length}</b></div>}
          <div className="card tile"><small>{t('Самый дорогой день')}</small><b>{money(td![1])}</b><small>{dayMonth(td![0])}</small></div>
          <a className="card tile" href={'#edit-' + big!.id}><small>{t('Самая крупная трата')}</small><b>{money(big!.amount)}</b><small>{show(big!.title)}, {dayMonth(big!.date)}</small></a>
        </div>}
      </div></div>
    </div>
  );
}
