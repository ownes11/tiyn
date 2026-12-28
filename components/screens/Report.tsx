'use client';
import { useEffect, useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Blank, CatIcon, Chips, go, Head, Icon, openOps, OpRow, Rank, useMask, useMoney, Way } from '../ui';
import { cat, personOf, SOURCES } from '../../lib/categories';
import { addMonths, dayMonth, monthLabel, monthOf, parse, span } from '../../lib/dates';
import { asText, report, show, versus, type Report } from '../../lib/report';
import { counted, inMonth } from '../../lib/stats';
import { toCsv } from '../../lib/export';
import { canSave, saveFile } from '../../lib/platform';
import { plural } from '../../lib/format';
import { t } from '../../lib/i18n';

type Tab = 'sum' | 'cats' | 'places' | 'people' | 'days' | 'in';
const times = (n: number) => `${n} ${plural(n, 'раз', 'раза', 'раз')}`;
const BANK = { kaspi: 'Kaspi', halyk: 'Halyk' };
/** Вкладка и месяц живут, пока открыто приложение: вернувшись из операции, человек попадает туда же */
let kept: Tab = 'sum';

export function ReportScreen({ month: m }: { month: string }) {
  const { now } = useStore();
  const { ops, profile } = useData();
  const r = useMemo(() => report(ops, profile, m, now), [ops, profile, m, now]);
  const [tab, setTab] = useState<Tab>(kept);
  const first = ops.reduce((a, o) => (o.date < a ? o.date : a), now).slice(0, 7);
  const tabs = ([['sum', 'Сводка', true], ['cats', 'Категории', r.total > 0], ['places', 'Места', r.places.length > 0], ['people', 'Люди', r.people.length > 0], ['days', 'Дни', r.total > 0], ['in', 'Доходы', r.from.length > 0]] as const).filter(x => x[2]);
  const at = tabs.some(x => x[0] === tab) ? tab : 'sum';
  const P = { r, m };
  return (
    <div className="page wide">
      <Head title={t('Полный разбор')} to="home" />
      <div className="period"><button className="ico" disabled={m <= first} onClick={() => go('report-' + addMonths(m, -1))} aria-label={t('Предыдущий месяц')}><Icon n="left" s={18} /></button><b aria-live="polite">{monthLabel(m)}</b><button className="ico" disabled={m >= monthOf(now)} onClick={() => go('report-' + addMonths(m, 1))} aria-label={t('Следующий месяц')}><Icon n="right" s={18} /></button></div>
      {!r.count && !r.skipped.length
        ? <Blank icon="file" title={t('За этот месяц данных нет')} text={t('Загрузите выписки Kaspi и Halyk за этот месяц, и здесь появится полный разбор.')}><button className="btn" onClick={() => go('upload')}>{t('Загрузить выписки')}</button></Blank>
        : <><Chips label={t('Разделы разбора')} value={at} onPick={v => { kept = v; setTab(v); }} items={tabs.map(x => [x[0], t(x[1])] as [Tab, string])} />
          {at === 'sum' ? <Summary {...P} /> : at === 'cats' ? <Cats {...P} /> : at === 'places' ? <Places {...P} /> : at === 'people' ? <People {...P} /> : at === 'days' ? <Days {...P} /> : <Incomes {...P} />}</>}
    </div>
  );
}
interface P { r: Report; m: string }

function Summary({ r, m }: P) {
  const { setProfile, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney(), mask = useMask();
  const [more, setMore] = useState(false), [csv, setCsv] = useState(false);
  useEffect(() => { let on = true; canSave().then(x => on && setCsv(x)); return () => { on = false; }; }, []);
  const copy = async () => { try { await navigator.clipboard.writeText(asText(r)); say(t('Разбор скопирован')); } catch { say(t('Не получилось скопировать')); } };
  const save = async () => { if (!(await saveFile(`tiyn-${m}.csv`, toCsv(inMonth(ops, m)), 'text/csv'))) say(t('Скачать здесь не получилось. Скопируйте разбор текстом.')); };
  const fine = (id: string) => { const before = profile.okay; setProfile({ okay: [...before, id].slice(-300) }); say(t('Больше не напомним про эту трату'), () => setProfile({ okay: before })); };
  const gaps = r.cover.filter(x => !x.c.full), all = r.cover.length > 0 && !gaps.length;
  const month = r.tips.reduce((s, x) => s + x.save, 0);
  return (
    <>
      <section className="hero vt-hero">
        <div><small>{t('Потрачено')}</small><strong>{money(r.total)}</strong><p className={'delta ' + (!r.d.pct ? '' : r.d.pct > 0 ? 'bad' : 'good')}>{r.d.pct ? <Icon n={r.d.pct > 0 ? 'up' : 'downTrend'} s={18} /> : null}{versus(r.d)}</p></div>
        <dl><div><dt>{t('Доходы')}</dt><dd>{money(r.income)}</dd></div><div><dt>{r.income >= r.total ? t('Осталось') : t('Больше дохода на')}</dt><dd>{money(Math.abs(r.income - r.total))}</dd></div></dl>
      </section>
      {all && <p className="verdict ok"><Icon n="check" s={18} /><span>{t('{0}: выписки за весь период', r.cover.map(x => BANK[x.bank]).join(', '))}</span></p>}
      {gaps.map(({ bank, c }) => <p key={bank} className="verdict bad"><Icon n="warn" s={18} /><span>{c.from ? t('{0}: есть только {1}, поэтому месяц посчитан не полностью', BANK[bank], span(c.from, c.to!)) : t('{0}: за этот месяц выписки нет', BANK[bank])}</span></p>)}
      {r.clear.dark > 0 && r.clear.pct < 95 && <a className="card clear" href="#review"><span className="row"><b>{t('Понятно, на что ушло')}</b><strong>{r.clear.pct}%</strong></span><span className="track"><i style={{ width: r.clear.pct + '%' }} /></span><span className="row"><small>{t('Не хватает ответов на {0}', money(r.clear.dark))}</small><Icon n="right" s={16} /></span></a>}
      <div className="cols">
        <div>
          {r.notes.length > 0 && <section className="card"><h2>{t('Главное')}</h2>
            {(more ? r.notes : r.notes.slice(0, 3)).map((n, i) => <div className="noteline" key={i}><span className={'round s ' + n.tone}><Icon n={n.icon} s={20} /></span><span className="grow"><b>{mask(n.title)}</b><small>{mask(n.text)}</small></span></div>)}
            {r.notes.length > 3 && !more && <button className="textbtn" onClick={() => setMore(true)}>{t('Показать ещё: {0}', r.notes.length - 3)}</button>}</section>}
          {r.skipped.length > 0 && <details className="card fold"><summary><b>{t('Что не вошло в траты и почему')}</b><Icon n="down" s={16} /></summary>
            {r.skipped.map(s => <details className="catrow" key={s.id}><summary><span className="grow"><b>{s.name}</b><small>{s.why}</small></span><b className="sum">{money(Math.max(s.out, s.in))}</b><Icon n="down" s={16} /></summary>{s.ops.map(o => <OpRow key={o.id} op={o} meta={dayMonth(o.date)} />)}</details>)}</details>}
        </div>
        <div>
          {r.odd.length > 0 && <section className="card"><h2>{t('Нетипичные траты')}</h2><small>{t('Сравнили с вашими прошлыми месяцами.')}</small>
            {r.odd.map(x => <div className="noteline" key={x.id}><CatIcon id={x.cat} s={38} /><span className="grow"><b>{mask(x.title)}</b><small>{mask(x.text)}</small>
              <span className="acts"><button onClick={() => fine(x.id)}>{t('Всё в порядке')}</button><button onClick={() => (x.op ? go('edit-' + x.op.id) : openOps({ cat: x.cat, month: m }))}>{t('Посмотреть')}</button></span></span></div>)}</section>}
          {r.tips.length > 0 && <section className="card"><h2>{t('Где можно сэкономить')}</h2>
            {r.tips.map(x => <div className="noteline" key={x.id}><CatIcon id={x.cat} s={38} /><span className="grow"><b>{x.title}</b><small>{mask(x.text)}</small></span><b className="sum in">{money(x.save)}</b></div>)}
            <p className="note">{t('Вместе это до {0} в месяц.', money(month))}</p></section>}
          {r.total > 0 && <Way solo to={'recap-' + m} icon="magic" title={t('Итоги месяца')} />}
        </div>
      </div>
      <div className="two"><button className="btn ghost" onClick={copy}><Icon n="copy" s={20} />{t('Скопировать')}</button>{csv ? <button className="btn ghost" onClick={save}><Icon n="download" s={20} />{t('Таблица CSV')}</button> : <button className="btn ghost" onClick={() => openOps({ month: m })}>{t('Все операции')}</button>}</div>
    </>
  );
}

function Cats({ r, m }: P) {
  const { profile } = useData(), money = useMoney();
  const pct = (v: number) => { const x = (v / r.total) * 100; return x > 0 && x < 1 ? '<1%' : Math.round(x) + '%'; };
  return (
    <section className="card">
      <h2>{t('На что ушли деньги')}</h2><small>{t('Нажмите на категорию, чтобы увидеть все места.')}</small>
      {r.cats.map(c => (
        <details className="catrow" key={c.id} style={{ '--c': cat(c.id).color } as React.CSSProperties}><summary><CatIcon id={c.id} />
          <span className="grow"><span className="row"><b>{t(cat(c.id).name)}</b><b className="sum">{money(c.total)}</b></span><span className="track" style={{ margin: '6px 0 4px' }}><i style={{ width: Math.max(2, (c.total / r.cats[0].total) * 100) + '%' }} /></span>
            <small>{pct(c.total)}, {c.count} {plural(c.count, 'операция', 'операции', 'операций')}{c.prev !== null && Math.abs(c.prev - c.total) >= 1 && !profile.hideSums ? ', ' + (c.total > c.prev ? t('больше на {0}', money(c.total - c.prev)) : t('меньше на {0}', money(c.prev - c.total))) : ''}</small></span><Icon n="down" s={16} /></summary>
          {c.places.map(p => <button key={p.key} className="place" onClick={() => openOps({ q: personOf(p), month: m })}><span className="grow">{show(p.title)}<small>{times(p.count)}{p.count > 1 ? ', ' + t('в среднем {0}', money(p.total / p.count)) : ''}</small></span><b>{money(p.total)}</b></button>)}
        </details>
      ))}
    </section>
  );
}
function Places({ r, m }: P) {
  const money = useMoney();
  return (
    <div className="cols"><div><section className="card"><h2>{t('Где вы тратите больше всего')}</h2>
      {r.places.map(p => <Rank key={p.key} id={p.cat} title={show(p.title)} sum={money(p.total)} part={p.total / r.places[0].total} hint={`${t(cat(p.cat).name)}, ${times(p.count)}`} onClick={() => openOps({ q: personOf(p), month: m })} />)}</section></div>
      <div>{r.often.length > 1 && <section className="card"><h2>{t('Куда вы ходите чаще всего')}</h2>
        {r.often.map(p => <button key={p.key} className="place" onClick={() => openOps({ q: personOf(p), month: m })}><CatIcon id={p.cat} s={38} /><span className="grow">{show(p.title)}<small>{t('в среднем {0}', money(p.total / p.count))}</small></span><b>{times(p.count)}</b></button>)}</section>}</div></div>
  );
}
function People({ r, m }: P) {
  const money = useMoney(), [all, setAll] = useState(false), plain = r.people.some(p => p.cat === 'transfer');
  return (
    <><section className="card"><h2>{t('Переводы людям')}</h2>
      {(all ? r.people : r.people.slice(0, 8)).map(p => <button key={p.key} className="place" onClick={() => openOps({ q: p.title, month: m })}><CatIcon id={p.cat} s={38} /><span className="grow">{p.title}<small>{t(cat(p.cat).name)}, {times(p.count)}{p.back ? ', ' + t('обратно {0}', money(p.back)) : ''}</small></span><b>{money(p.total)}</b></button>)}
      {r.people.length > 8 && !all && <button className="textbtn" onClick={() => setAll(true)}>{t('Показать всех: {0}', r.people.length)}</button>}</section>
      {plain && <a className="way solo" href="#people"><span className="round"><Icon n="users" s={22} /></span><span className="grow"><b>{t('Отметить, за что эти переводы')}</b><small>{t('Покупка, семья, қарыз или подарок')}</small></span><Icon n="right" s={16} /></a>}</>
  );
}
function Days({ r, m }: P) {
  const { ops, profile } = useData(), { now } = useStore(), money = useMoney();
  const max = Math.max(1, ...r.days), [pick, setPick] = useState(() => r.days.indexOf(max) + 1), iso = (d: number) => `${m}-${String(d).padStart(2, '0')}`;
  // Ступени цвета по величине: самый дорогой день не должен делать остальные одинаково бледными
  const sorted = r.days.filter(v => v > 0).sort((a, b) => a - b), level = (v: number) => (!v ? 0 : 1 + Math.min(4, Math.floor((sorted.findIndex(x => x >= v) / sorted.length) * 5)));
  const lead = (parse(iso(1)).getDay() + 6) % 7, wmax = Math.max(1, ...r.weekdays.map(w => w.avg));
  const list = useMemo(() => counted(ops).filter(o => o.date === iso(pick) && o.kind === 'out').sort((a, b) => b.amount - a.amount), [ops, pick, m]);
  return (
    <div className="cols"><div>
      <section className="card"><h2>{t('Траты по дням')}</h2>
        <div className="heat">{r.weekdays.map(w => <small key={w.name}>{w.name}</small>)}{Array.from({ length: lead }, (_, i) => <span key={'x' + i} />)}
          {r.days.map((v, i) => <button key={i} className={'l' + level(v)} disabled={iso(i + 1) > now} aria-pressed={pick === i + 1} aria-label={`${dayMonth(iso(i + 1))}: ${money(v)}`} onClick={() => setPick(i + 1)}>{i + 1}</button>)}</div>
        <div className="scale">{t('меньше')}{[1, 2, 3, 4, 5].map(i => <i key={i} style={{ background: `var(--h${i})` }} />)}{t('больше')}</div></section>
    </div><div>
      <section className="card"><div className="row"><h2>{dayMonth(iso(pick))}</h2><b>{money(r.days[pick - 1])}</b></div>
        {list.map(o => <OpRow key={o.id} op={o} />)}{!list.length && <p className="muted">{t('В этот день трат не было.')}</p>}</section>
      <section className="card"><h2>{t('Покупки в среднем по дням недели')}</h2>
        <div className="bars low">{r.weekdays.map(w => <div key={w.name} role="img" aria-label={`${w.name}: ${money(w.avg)}`}><small>{profile.hideSums || !w.avg ? '' : (w.avg / 1000).toFixed(w.avg < 9950 ? 1 : 0).replace('.', ',')}</small><i style={{ height: w.avg ? Math.max(3, (w.avg / wmax) * 60) : 2 }} /><span>{w.name}</span></div>)}</div><small>{t('тыс. ₸')}</small></section>
    </div></div>
  );
}
function Incomes({ r, m }: P) {
  const money = useMoney();
  return <section className="card"><div className="row"><h2>{t('Откуда пришли деньги')}</h2><b className="in">{money(r.income)}</b></div>
    {r.from.slice(0, 20).map(p => <button key={p.key} className="place" onClick={() => openOps({ q: p.title, month: m })}><CatIcon id={p.cat} s={38} /><span className="grow">{show(p.title)}<small>{t(cat(p.cat).name)}, {times(p.count)}</small></span><b className="in">+{money(p.total)}</b></button>)}</section>;
}
