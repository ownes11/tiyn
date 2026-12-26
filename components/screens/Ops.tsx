'use client';
import { useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Blank, CatIcon, Chips, go, Icon, OpRow, preset, Roll, Sheet, Stars, Top, useMask, useMoney } from '../ui';
import { Night } from '../Night';
import { addDays, addMonths, dayMonth, lastDay, monthLabel, monthOf, monthShort, span, weekday } from '../../lib/dates';
import { cat, SOURCES } from '../../lib/categories';
import { byCat, counted, sum } from '../../lib/stats';
import { lastMonth } from '../../lib/insights';
import { lenses, type LensId } from '../../lib/lens';
import { num, plural } from '../../lib/format';
import { show } from '../../lib/report';
import { t } from '../../lib/i18n';
import type { Op } from '../../lib/types';

interface F { src: 'all' | 'kaspi' | 'halyk' | 'cash'; kind: 'all' | 'out' | 'in' | 'off'; cats: string[]; from: string; to: string; min: number; max: number; lens: LensId | '' }
const NONE: Omit<F, 'from' | 'to'> = { src: 'all', kind: 'all', cats: [], min: 0, max: 0, lens: '' };
const KIND = { all: 'Всё', out: 'Расходы', in: 'Доходы', off: 'Не считаются' } as const;
const SUMS: [number, number][] = [[0, 0], [0, 2000], [2000, 10000], [10000, 50000], [50000, 0]];
type Panel = 'when' | 'kind' | 'src' | 'sum' | '';
/** Фильтр не сбрасываем, пока человек открывает операцию и возвращается */
const kept: { q: string; f: F | null; limit: number } = { q: '', f: null, limit: 60 };
const month = (m: string) => ({ from: m + '-01', to: lastDay(m) });

export function Ops() {
  const { now } = useStore();
  const { ops, profile } = useData();
  const money = useMoney(), mask = useMask();
  const first = useMemo(() => ops.reduce((a, o) => (o.date < a ? o.date : a), now), [ops, now]), final = useMemo(() => ops.reduce((a, o) => (o.date > a ? o.date : a), now), [ops, now]);
  const [init] = useState(() => {
    const x = { ...preset };
    if (x.q || x.cat || x.month || x.day || x.from || x.src) Object.assign(kept, { q: x.q, limit: 60, f: { ...NONE, cats: x.cat ? [x.cat] : [], src: x.src || 'all', ...(x.month ? month(x.month) : { from: x.day || x.from, to: x.day || x.to }) } });
    Object.assign(preset, { q: '', cat: '', month: '', day: '', from: '', to: '', src: '' });
    // Без особой просьбы показываем последний месяц с данными: так небо и итоги сразу о том, что было недавно
    return { q: kept.q, limit: kept.limit, f: kept.f ?? { ...NONE, ...month(lastMonth(ops, now)) } };
  });
  const [q, setQ0] = useState(init.q), [f, setF0] = useState<F>(init.f), [limit, setLimit0] = useState(init.limit), [panel, setPanel] = useState<Panel>('');
  const setLimit = (n: number) => { kept.limit = n; setLimit0(n); }, setQ = (s: string) => { kept.q = s; setQ0(s); setLimit(60); }, setF = (p: Partial<F>) => { kept.f = { ...f, ...p }; setF0(kept.f); setLimit(60); };

  const from = f.from || first, to = f.to || final, m = f.from && f.from.endsWith('-01') && f.to === lastDay(monthOf(f.from)) ? monthOf(f.from) : '';
  const real = useMemo(() => new Map(counted(ops).map(o => [o.id, o])), [ops]);
  /** Всё за выбранное время по выбранным счетам: из этого складываются небо, подборки и категории */
  const base = useMemo(() => ops.filter(o => o.date >= from && o.date <= to && (f.src === 'all' || o.source === f.src)), [ops, from, to, f.src]);
  const fair = useMemo(() => base.flatMap(o => real.get(o.id) ?? []), [base, real]);
  const sets = useMemo(() => lenses(fair, ops, profile.rules), [fair, ops, profile.rules]), lens = sets.find(l => l.id === f.lens);
  const cats = useMemo(() => byCat(fair), [fair]), palette = [...cats, ...byCat(fair, 'in')].map(c => c[0]);
  const fits = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (o: Op) => (f.kind === 'all' || (f.kind === 'off' ? !!o.own || o.excluded : o.kind === f.kind && !o.own && !o.excluded))
      && (!f.cats.length || (f.cats.includes(cat(o.cat).id) && !o.own)) && (!f.min || o.amount >= f.min) && (!f.max || o.amount <= f.max)
      && (!s || `${o.title} ${show(o.title)} ${t(cat(o.cat).name)} ${SOURCES[o.source]} ${o.note} ${o.raw ?? ''} ${o.items?.map(i => i.name).join(' ') ?? ''}`.toLowerCase().includes(s));
  }, [f, q]);
  const list = useMemo(() => base.filter(o => fits(o) && (!lens || lens.ids.has(o.id))).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt), [base, fits, lens]);
  const lit = useMemo(() => new Set(list.map(o => o.id)), [list]), mine = useMemo(() => list.flatMap(o => real.get(o.id) ?? []), [list, real]);
  const night = useMemo(() => base.filter(o => f.kind === 'off' ? !real.has(o.id) : real.has(o.id)), [base, real, f.kind]);
  const spent = sum(mine), got = sum(mine, 'in'), onlyIn = got > 0 && !spent;
  const narrow = f.kind !== 'all' || f.cats.length > 0 || !!f.min || !!f.max || !!lens || !!q.trim(), any = narrow || f.src !== 'all';
  const elsewhere = useMemo(() => (q.trim() && (f.from || f.to) ? ops.filter(o => (o.date < from || o.date > to) && (f.src === 'all' || o.source === f.src) && fits(o)).length : 0), [ops, q, f, from, to, fits]);
  const reset = () => { setQ(''); setF({ ...NONE }); };

  const days = new Map<string, Op[]>();
  for (const o of list.slice(0, limit)) days.set(o.date, [...(days.get(o.date) ?? []), o]);
  const months = useMemo(() => { const s = new Set(ops.map(o => monthOf(o.date))), r: string[] = []; for (let x = monthOf(now); r.length < 24 && x >= monthOf(first); x = addMonths(x, -1)) if (s.has(x)) r.push(x); return r; }, [ops, now, first]);
  const when = m ? monthLabel(m) : !f.from && !f.to ? t('Всё время') : /-01-01$/.test(from) && to === from.slice(0, 4) + '-12-31' ? from.slice(0, 4) : span(from, to);
  const k = (n: number) => num(n), sumName = (a: number, b: number) => (!a && !b ? t('Любая сумма') : !a ? t('До {0} ₸', k(b)) : !b ? t('От {0} ₸', k(a)) : `${k(a)}–${k(b)} ₸`);
  const year = now.slice(0, 4), quick: [string, string, string][] = [[t('7 дней'), addDays(now, -6), now], [t('30 дней'), addDays(now, -29), now], [year, year + '-01-01', year + '-12-31'], [t('Всё время'), '', '']];
  const count = (kind: F['kind']) => base.filter(o => kind === 'all' || (kind === 'off' ? !!o.own || o.excluded : o.kind === kind && !o.own && !o.excluded)).length;
  const note = lens ? mask(lens.note) : '';

  if (!ops.length) return <div className="page"><Top title={t('Операции')} /><Blank icon="rows" title={t('Операций пока нет')} text={t('Загрузите выписку или запишите первую трату.')}><button className="btn" onClick={() => go('add')}>{t('Добавить')}</button></Blank></div>;
  return (
    <div className="page atlas ledgerpage">
      <section className="dusk"><Stars />
        <Top title={t('Операции')} />
        <div className="search glass"><Icon n="search" s={20} /><input id="search" type="search" aria-label={t('Поиск')} placeholder={t('Magnum, такси, кафе…')} value={q} onChange={e => setQ(e.target.value)} />{q && <button className="ico" onClick={() => setQ('')} aria-label={t('Очистить поиск')}><Icon n="x" s={16} /></button>}</div>
        <div className="dawnhead"><div className="months">{m && <button className="ico" disabled={from <= first} onClick={() => setF(month(addMonths(m, -1)))} aria-label={t('Предыдущий месяц')}><Icon n="left" s={18} /></button>}
          <button className="period" onClick={() => setPanel('when')} aria-label={t('Период') + ': ' + when}>{when}<Icon n="down" s={14} /></button>
          {m && <button className="ico" disabled={m >= monthOf(now)} onClick={() => setF(month(addMonths(m, 1)))} aria-label={t('Следующий месяц')}><Icon n="right" s={18} /></button>}</div>
          <strong><span className="sr">{onlyIn ? t('Получено') : t('Потрачено')}: </span>{onlyIn && '+'}<Roll to={onlyIn ? got : spent} /></strong>
          <p aria-live="polite">{num(list.length)} {plural(list.length, 'операция', 'операции', 'операций')}{got > 0 && spent > 0 && ', ' + t('пришло {0}', money(got))}</p></div>
        <div className="slots" role="group" aria-label={t('Фильтры')}>
          {([['kind', t(KIND[f.kind]), f.kind !== 'all'], ['src', f.src === 'all' ? t('Все счета') : t(SOURCES[f.src]), f.src !== 'all'], ['sum', sumName(f.min, f.max), !!(f.min || f.max)]] as const).map(([id, name, act]) => <button key={id} className={act ? 'on' : ''} onClick={() => setPanel(id)}>{name}<Icon n="down" s={12} /></button>)}
        </div>
        <Night ops={night} lit={lit} from={from} to={to} on={narrow} onDays={(a, b) => setF({ from: a, to: b })} label={t('Небо операций: чем выше и ярче звезда, тем больше сумма')} />
      </section>

      {sets.length > 0 && <div className="lenses" role="group" aria-label={t('Подборки')}>{sets.map(l => <button key={l.id} aria-pressed={f.lens === l.id} style={{ '--c': l.color } as React.CSSProperties} onClick={() => setF({ lens: f.lens === l.id ? '' : l.id, ...(f.lens === l.id ? {} : { kind: 'all', cats: [], min: 0, max: 0 }) })}><span><i><Icon n={l.icon} s={26} /></i><em>{num(l.count)}</em></span>{l.name}</button>)}</div>}
      {cats.length > 1 && <div className="palette" role="group" aria-label={t('Категории')}>{palette.map(id => <button key={id} aria-pressed={f.cats.includes(id)} style={{ '--c': cat(id).color } as React.CSSProperties} onClick={() => setF({ lens: '', cats: f.cats.includes(id) ? f.cats.filter(x => x !== id) : [...f.cats, id] })}><CatIcon id={id} s={28} />{t(cat(id).name)}</button>)}</div>}

      {(any || !m) && <div className="answer"><p>{note || (narrow || f.src !== 'all' ? t('Показаны {0} из {1}.', num(list.length), num(ops.filter(o => o.date >= from && o.date <= to).length)) : t('Ведите по небу вбок, чтобы выбрать дни.'))}</p>
        {lens?.id === 'dark' && <a className="btn slim" href="#review">{t('Разобрать')}</a>}
        {any && <button className="textbtn" onClick={reset}><Icon n="x" s={14} />{t('Сбросить')}</button>}</div>}
      {!any && m && <p className="legend hintline">{t('Каждая звезда это операция: чем выше, тем дороже. Нажмите на звезду, чтобы узнать какая, или проведите вбок, чтобы выбрать дни.')}</p>}
      {elsewhere > 0 && <button className="btn ghost other" onClick={() => setF({ from: '', to: '' })}>{t('Найдено за другое время: {0}. Показать всё', num(elsewhere))}</button>}

      <div className="chron">{[...days].map(([day, items]) => {
        // Итог дня считаем по всему списку: последний показанный день может быть обрезан
        const out = sum(mine.filter(o => o.date === day)), solo = day === now ? t('Сегодня') : day === addDays(now, -1) ? t('Вчера') : '';
        return (
          <section key={day} className="chapter" aria-label={dayMonth(day)}>
            <div className="date"><div><b>{Number(day.slice(8))}</b><small>{m ? weekday(day) : monthShort(monthOf(day))}</small></div></div>
            <div className="acts2"><div className="row"><small>{solo || (m ? `${items.length} ${plural(items.length, 'операция', 'операции', 'операций')}` : day.slice(0, 4) !== now.slice(0, 4) ? `${weekday(day)}, ${day.slice(0, 4)}` : weekday(day))}</small>{out > 0 && <small>{money(out)}</small>}</div>{items.map(o => <OpRow key={o.id} op={o} />)}</div>
          </section>
        );
      })}</div>
      {list.length > limit && <button className="btn ghost other" onClick={() => setLimit(limit + 60)}>{t('Показать ещё: {0}', num(list.length - limit))}</button>}
      {!list.length && !elsewhere && <Blank icon="search" title={t('Ничего не нашлось')} text={t('Попробуйте другое слово или уберите фильтры.')}><button className="btn ghost" onClick={() => { setQ(''); setF({ ...NONE, from: '', to: '' }); }}>{t('Показать все операции')}</button></Blank>}

      <Sheet open={panel === 'when'} onClose={() => setPanel('')} title={t('За какое время')}>
        <Chips wrap label={t('Период')} value={quick.find(x => x[1] === f.from && x[2] === f.to)?.[0] ?? ''} onPick={n => { const x = quick.find(y => y[0] === n)!; setF({ from: x[1], to: x[2] }); setPanel(''); }} items={quick.map(x => [x[0], x[0]])} />
        <div className="stack"><span className="lab">{t('Месяц')}</span><div className="monthgrid">{months.map(x => { const v = sum([...real.values()].filter(o => monthOf(o.date) === x)); return <button key={x} aria-pressed={x === m} onClick={() => { setF(month(x)); setPanel(''); }}><b>{monthLabel(x).replace(' ' + year, '')}</b><small>{money(v)}</small></button>; })}</div></div>
        <div className="two"><span><label htmlFor="f-from">{t('С даты')}</label><input id="f-from" className="field" type="date" max={f.to || now} value={f.from} onChange={e => setF({ from: e.target.value })} /></span><span><label htmlFor="f-to">{t('По дату')}</label><input id="f-to" className="field" type="date" min={f.from || undefined} value={f.to} onChange={e => setF({ to: e.target.value })} /></span></div>
        <button className="btn" onClick={() => setPanel('')}>{t('Показать: {0}', num(list.length))}</button>
      </Sheet>
      <Sheet open={panel === 'kind'} onClose={() => setPanel('')} title={t('Что показать')}>
        <div className="picks">{(['all', 'out', 'in', 'off'] as const).map(x => <button key={x} aria-pressed={f.kind === x} onClick={() => { setF({ kind: x, lens: '' }); setPanel(''); }}><span className="grow"><b>{t(KIND[x])}</b>{x === 'off' && <small>{t('Переводы между своими счетами и то, что вы исключили')}</small>}</span><em>{num(count(x))}</em></button>)}</div>
      </Sheet>
      <Sheet open={panel === 'src'} onClose={() => setPanel('')} title={t('С каких счетов')}>
        <div className="picks">{(['all', 'kaspi', 'halyk', 'cash'] as const).map(x => { const n = ops.filter(o => o.date >= from && o.date <= to && (x === 'all' || o.source === x)).length; return <button key={x} aria-pressed={f.src === x} disabled={!n} onClick={() => { setF({ src: x }); setPanel(''); }}><b className="grow">{x === 'all' ? t('Все счета') : t(SOURCES[x])}</b><em>{num(n)}</em></button>; })}</div>
      </Sheet>
      <Sheet open={panel === 'sum'} onClose={() => setPanel('')} title={t('На какую сумму')}>
        <div className="picks">{SUMS.map(([a, b]) => <button key={a + '-' + b} aria-pressed={f.min === a && f.max === b} onClick={() => { setF({ min: a, max: b }); setPanel(''); }}><b className="grow">{sumName(a, b)}</b><em>{num(fair.filter(o => o.amount >= a && (!b || o.amount <= b)).length)}</em></button>)}</div>
        <div className="two">{([['min', 'От, ₸'], ['max', 'До, ₸']] as const).map(([id, n]) => <span key={id}><label htmlFor={'f-' + id}>{t(n)}</label><input id={'f-' + id} className="field" inputMode="numeric" value={f[id] || ''} onChange={e => setF({ [id]: Number(e.target.value.replace(/\D/g, '').slice(0, 9)) })} /></span>)}</div>
        <button className="btn" onClick={() => setPanel('')}>{t('Показать: {0}', num(list.length))}</button>
      </Sheet>
    </div>
  );
}
