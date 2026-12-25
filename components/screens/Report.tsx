'use client';
import { useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { go, Head, Icon, openOps, OpRow, useMoney } from '../ui';
import { cat, personOf, SOURCES } from '../../lib/categories';
import { addMonths, dayMonth, monthLabel, monthOf, span } from '../../lib/dates';
import { asText, report, show, versus } from '../../lib/report';
import { unknown } from '../../lib/review';
import { inMonth } from '../../lib/stats';
import { toCsv } from '../../lib/export';
import { saveFile } from '../../lib/platform';
import { plural } from '../../lib/format';
import { t } from '../../lib/i18n';

const times = (n: number) => `${n} ${plural(n, 'раз', 'раза', 'раз')}`;
export function ReportScreen({ month: m }: { month: string }) {
  const { now, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney();
  const r = useMemo(() => report(ops, profile, m, now), [ops, profile, m, now]);
  const ask = useMemo(() => unknown(inMonth(ops, m), profile.rules), [ops, m, profile.rules]);
  const [all, setAll] = useState(false), [more, setMore] = useState(false);
  const first = ops.reduce((a, o) => (o.date < a ? o.date : a), now).slice(0, 7);
  const pct = (v: number) => { const x = (v / r.total) * 100; return x > 0 && x < 1 ? '<1%' : Math.round(x) + '%'; };
  const hide = (s: string) => (profile.hideSums ? s.replace(/\d[\d\u00a0]*(,\d\d)?\u00a0₸/g, money(0)) : s);
  const max = Math.max(1, ...r.days), wmax = Math.max(1, ...r.weekdays.map(w => w.avg));
  const copy = async () => { try { await navigator.clipboard.writeText(asText(r)); say(t('Разбор скопирован')); } catch { say(t('Не получилось скопировать')); } };
  const csv = async () => { if (!(await saveFile(`tiyn-${m}.csv`, toCsv(inMonth(ops, m)), 'text/csv'))) say(t('Скачать здесь не получилось. Скопируйте разбор текстом.')); };
  const toOwn = r.people.filter(p => p.cat === 'transfer');

  return (
    <div className="page">
      <Head title={t('Полный разбор')} to="home" />
      <div className="period"><button className="ico" disabled={m <= first} onClick={() => go('report-' + addMonths(m, -1))} aria-label={t('Предыдущий месяц')}><Icon n="left" s={20} /></button><b aria-live="polite">{monthLabel(m)}</b><button className="ico" disabled={m >= monthOf(now)} onClick={() => go('report-' + addMonths(m, 1))} aria-label={t('Следующий месяц')}><Icon n="right" s={20} /></button></div>

      {!r.count && !r.skipped.length ? <div className="card center"><b>{t('За этот месяц данных нет')}</b><p className="muted">{t('Загрузите выписки Kaspi и Halyk за этот месяц, и здесь появится полный разбор.')}</p><button className="btn" onClick={() => go('upload')}>{t('Загрузить выписки')}</button></div> : <>
        <section className="hero">
          <div><small>{t('Потрачено')}</small><strong>{money(r.total)}</strong>
            <p>{versus(r.d)}</p></div>
          <dl>{(['kaspi', 'halyk', 'cash'] as const).map(s => <div key={s} className={s === 'cash' ? 'y' : ''}><dt>{t(SOURCES[s])}</dt><dd>{money(r.src[s])}</dd></div>)}</dl>
          <dl className="twocol"><div><dt>{t('Доходы')}</dt><dd>{money(r.income)}</dd></div><div><dt>{r.income >= r.total ? t('Осталось') : t('Потрачено сверх дохода')}</dt><dd>{money(Math.abs(r.income - r.total))}</dd></div></dl>
        </section>

        {r.cover.map(({ bank, c }) => <p key={bank} className={c.full ? 'verdict ok' : 'verdict bad'}><Icon n={c.full ? 'check' : 'warn'} s={18} /><span>{c.full ? t('{0}: выписка за весь период', bank === 'kaspi' ? 'Kaspi' : 'Halyk') : c.from ? t('{0}: есть только {1}, поэтому месяц посчитан не полностью', bank === 'kaspi' ? 'Kaspi' : 'Halyk', span(c.from, c.to!)) : t('{0}: за этот месяц выписки нет', bank === 'kaspi' ? 'Kaspi' : 'Halyk')}</span></p>)}
        {ask.length > 0 && <a className="alert" href="#review"><span className="coin" style={{ width: 36, height: 36, fontSize: 14 }}>{ask.length}</span><span className="grow"><b>{t('Уточните категории')}</b><small>{t('Не узнали места на {0}. Разбор станет точнее.', money(ask.reduce((s, x) => s + x.total, 0)))}</small></span><Icon n="right" s={18} /></a>}

        {r.notes.length > 0 && <section className="card"><h2>{t('Главное')}</h2>
          {(more ? r.notes : r.notes.slice(0, 4)).map((n, i) => <div className="noteline" key={i}><span className={'round s ' + n.tone}><Icon n={n.icon} s={18} /></span><span className="grow"><b>{hide(n.title)}</b><small>{hide(n.text)}</small></span></div>)}
          {r.notes.length > 4 && !more && <button className="textbtn" onClick={() => setMore(true)}>{t('Показать ещё: {0}', r.notes.length - 4)}</button>}</section>}

        {r.total > 0 && <section className="card"><h2>{t('На что ушли деньги')}</h2><p className="muted small">{t('Нажмите на категорию, чтобы увидеть все места.')}{r.d.was > 0 && ' ' + t('Со знаком + или − показано изменение к прошлому месяцу.')}</p>
          <div className="stackbar" aria-hidden="true">{r.cats.map(c => <i key={c.id} style={{ flexGrow: c.total, background: cat(c.id).color }} />)}</div>
          {r.cats.map((c, i) => (
            <details className="catrow" key={c.id} open={i === 0}><summary>
              <i className="sw" style={{ background: cat(c.id).color }} /><span className="grow"><b>{t(cat(c.id).name)}</b><small>{pct(c.total)} · {c.count} {plural(c.count, 'операция', 'операции', 'операций')}{c.prev !== null && c.prev !== c.total && !profile.hideSums ? ` · ${c.total > c.prev ? '+' : '−'}${money(Math.abs(c.total - c.prev))}` : ''}</small></span><b className="sum">{money(c.total)}</b><Icon n="right" s={16} /></summary>
              {c.places.map(p => <button key={p.key} className="place" onClick={() => openOps(personOf(p))}><span className="grow">{show(p.title)}<small>{times(p.count)}{p.count > 1 ? ', ' + t('в среднем {0}', money(p.total / p.count)) : ''}</small></span><b>{money(p.total)}</b></button>)}
            </details>
          ))}</section>}

        {r.places.length > 1 && <section className="card"><h2>{t('Где вы тратите больше всего')}</h2>
          {r.places.map(p => <button key={p.key} className="place bar1" onClick={() => openOps(personOf(p))}><span className="grow">{show(p.title)}<small>{t(cat(p.cat).name)} · {times(p.count)}</small><span className="track"><i style={{ width: (p.total / r.places[0].total) * 100 + '%', background: cat(p.cat).color }} /></span></span><b>{money(p.total)}</b></button>)}</section>}
        {r.often.length > 1 && <section className="card"><h2>{t('Куда вы ходите чаще всего')}</h2>
          {r.often.map(p => <button key={p.key} className="place" onClick={() => openOps(personOf(p))}><span className="grow">{show(p.title)}<small>{t('в среднем {0}', money(p.total / p.count))}</small></span><b>{times(p.count)}</b></button>)}</section>}

        {r.people.length > 0 && <section className="card"><h2>{t('Переводы людям')}</h2>
          {(all ? r.people : r.people.slice(0, 6)).map(p => <button key={p.key} className="place" onClick={() => openOps(p.title)}><span className="grow">{p.title}<small>{t(cat(p.cat).name)} · {times(p.count)}{p.back ? ' · ' + t('обратно {0}', money(p.back)) : ''}</small></span><b>{money(p.total)}</b></button>)}
          {r.people.length > 6 && !all && <button className="textbtn" onClick={() => setAll(true)}>{t('Показать всех: {0}', r.people.length)}</button>}
          {toOwn.length > 0 && <a className="note link2" href="#people">{t('Отметьте, за что эти переводы: покупка, семья, қарыз или подарок. Тогда они попадут в нужную категорию.')}</a>}</section>}

        {r.total > 0 && <section className="card"><h2>{t('По дням')}</h2>
          <div className="daybars" role="img" aria-label={t('Траты по дням месяца')}>{r.days.map((v, i) => <i key={i} title={`${dayMonth(m + '-' + String(i + 1).padStart(2, '0'))}: ${money(v)}`} style={{ height: v ? Math.max(3, (v / max) * 84) : 2 }} className={v === max ? 'on' : ''} />)}</div>
          <div className="row"><small>1</small><small>{Math.ceil(r.days.length / 2)}</small><small>{r.days.length}</small></div>
          <h3>{t('Покупки в среднем по дням недели')}</h3>
          <div className="bars low">{r.weekdays.map(w => <div key={w.name} role="img" aria-label={`${w.name}: ${money(w.avg)}`}><small>{profile.hideSums || !w.avg ? '' : (w.avg / 1000).toFixed(w.avg < 9950 ? 1 : 0).replace('.', ',')}</small><i style={{ height: w.avg ? Math.max(3, (w.avg / wmax) * 60) : 2 }} className={w.avg === wmax ? 'on' : ''} /><span>{w.name}</span></div>)}</div><small>{t('тыс. ₸')}</small></section>}

        {r.from.length > 0 && <section className="card"><h2>{t('Откуда пришли деньги')}</h2>
          {r.from.slice(0, 10).map(p => <button key={p.key} className="place" onClick={() => openOps(p.title)}><span className="grow">{show(p.title)}<small>{t(cat(p.cat).name)} · {times(p.count)}</small></span><b className="in">+{money(p.total)}</b></button>)}</section>}

        {r.cuts.length > 0 && <section className="card"><h2>{t('Где проще сэкономить')}</h2><p className="muted small">{t('Если тратить на пятую часть меньше:')}</p>
          {r.cuts.map(c => <div className="place" key={c.id}><span className="grow">{t(cat(c.id).name)}<small>{t('сейчас {0}', money(c.total))}</small></span><b className="in">{money(c.save)}</b></div>)}
          <p className="note">{t('Вместе это {0} в месяц и {1} за год.', money(r.cuts.reduce((s, c) => s + c.save, 0)), money(r.cuts.reduce((s, c) => s + c.save, 0) * 12))}</p></section>}

        {r.skipped.length > 0 && <section className="card"><h2>{t('Что не вошло в траты и почему')}</h2>
          {r.skipped.map(s => <details className="catrow" key={s.id}><summary><span className="grow"><b>{s.name}</b><small>{s.why}</small></span><b className="sum">{money(Math.max(s.out, s.in))}</b><Icon n="right" s={16} /></summary>{s.ops.map(o => <OpRow key={o.id} op={o} meta={dayMonth(o.date)} />)}</details>)}</section>}

        <div className="two"><button className="btn ghost" onClick={copy}>{t('Скопировать текстом')}</button><button className="btn ghost" onClick={csv}>{t('Скачать таблицу CSV')}</button></div>
      </>}
    </div>
  );
}
