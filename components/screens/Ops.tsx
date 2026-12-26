'use client';
import { useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Blank, CatIcon, Chips, go, Icon, OpRow, preset, Sheet, Top, useMoney } from '../ui';
import { addMonths, dayLabel, monthLabel, monthOf, span } from '../../lib/dates';
import { cat, IN, OUT, SOURCES } from '../../lib/categories';
import { counted, sum } from '../../lib/stats';
import { show } from '../../lib/report';
import { t } from '../../lib/i18n';
import type { Op } from '../../lib/types';

interface F { src: 'all' | 'kaspi' | 'halyk' | 'cash'; kind: 'all' | 'out' | 'in' | 'off'; cats: string[]; month: string; from: string; to: string }
const NONE: F = { src: 'all', kind: 'all', cats: [], month: '', from: '', to: '' };
/** Фильтр не сбрасываем, пока человек открывает операцию и возвращается */
const kept = { q: '', f: NONE, limit: 60 };
export function Ops() {
  const { now } = useStore();
  const { ops } = useData();
  const money = useMoney();
  const [init] = useState(() => { const x = { ...preset }; if (x.q || x.cat || x.month || x.day || x.from || x.src) Object.assign(kept, { q: x.q, f: { ...NONE, cats: x.cat ? [x.cat] : [], month: x.month, from: x.day || x.from, to: x.day || x.to, src: x.src || 'all' }, limit: 60 }); Object.assign(preset, { q: '', cat: '', month: '', day: '', from: '', to: '', src: '' }); return { ...kept }; });
  const [q, setQ0] = useState(init.q), [f, setF0] = useState<F>(init.f), [limit, setLimit0] = useState(init.limit), [open, setOpen] = useState(false);
  const setLimit = (n: number) => { kept.limit = n; setLimit0(n); }, setQ = (s: string) => { kept.q = s; setQ0(s); setLimit(60); }, setF = (p: Partial<F>) => { kept.f = { ...f, ...p }; setF0(kept.f); setLimit(60); };
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return ops.filter(o => (f.src === 'all' || o.source === f.src)
        && (f.kind === 'all' || (f.kind === 'off' ? !!o.own || o.excluded : o.kind === f.kind && !o.own && !o.excluded))
        && (!f.cats.length || (f.cats.includes(cat(o.cat).id) && !o.own)) && (!f.month || monthOf(o.date) === f.month) && (!f.from || o.date >= f.from) && (!f.to || o.date <= f.to)
        && (!s || `${o.title} ${show(o.title)} ${t(cat(o.cat).name)} ${SOURCES[o.source]} ${o.note} ${o.raw ?? ''} ${o.items?.map(i => i.name).join(' ') ?? ''}`.toLowerCase().includes(s)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [ops, f, q]);
  const real = useMemo(() => { const ids = new Set(list.map(o => o.id)); return counted(ops).filter(o => ids.has(o.id)); }, [ops, list]);
  const days = new Map<string, Op[]>();
  for (const o of list.slice(0, limit)) days.set(o.date, [...(days.get(o.date) ?? []), o]);
  const used = useMemo(() => new Set(ops.filter(o => !o.own).map(o => cat(o.cat).id)), [ops]);
  const months = useMemo(() => { const s = new Set(ops.map(o => monthOf(o.date))), r: string[] = []; for (let m = monthOf(now); r.length < 24 && [...s].some(x => x <= m); m = addMonths(m, -1)) if (s.has(m)) r.push(m); return r; }, [ops, now]);
  const KIND = { out: 'Расходы', in: 'Доходы', off: 'Не считаются' } as const;
  const active: [string, () => void][] = [
    ...(f.month ? [[monthLabel(f.month), () => setF({ month: '' })] as [string, () => void]] : []),
    ...(f.from || f.to ? [[f.from && f.to ? span(f.from, f.to) : f.from ? t('с {0}', dayLabel(f.from, now)) : t('до {0}', dayLabel(f.to, now)), () => setF({ from: '', to: '' })] as [string, () => void]] : []),
    ...(f.src !== 'all' ? [[t(SOURCES[f.src]), () => setF({ src: 'all' })] as [string, () => void]] : []),
    ...(f.kind !== 'all' ? [[t(KIND[f.kind]), () => setF({ kind: 'all' })] as [string, () => void]] : []),
    ...f.cats.map(c => [t(cat(c).name), () => setF({ cats: f.cats.filter(x => x !== c) })] as [string, () => void]),
  ];
  const filtered = active.length > 0 || !!q.trim();

  return (
    <div className="page">
      <Top title={t('Операции')} />
      <div className="inline"><div className="search"><Icon n="search" s={20} /><input id="search" type="search" aria-label={t('Поиск')} placeholder={t('Magnum, такси, кафе…')} value={q} onChange={e => setQ(e.target.value)} /></div>
        <button className="filter" onClick={() => setOpen(true)} aria-label={t('Фильтры') + (active.length ? ': ' + active.length : '')}><Icon n="filter" s={22} />{active.length > 0 && <i>{active.length}</i>}</button></div>
      {active.length > 0 && <div className="chips">{active.map(([n, off]) => <button key={n} className="chip on" onClick={off} aria-label={t('Убрать фильтр: {0}', n)}>{n}<Icon n="x" s={14} /></button>)}</div>}
      {filtered && list.length > 0 && <div className="card row"><span><small>{t('Потрачено')}</small><b className="big">{money(sum(real))}</b></span>{sum(real, 'in') > 0 && <span><small>{t('Получено')}</small><b className="big in">{money(sum(real, 'in'))}</b></span>}<span className="right"><small>{t('Операций')}</small><b className="big">{list.length}</b></span></div>}
      {[...days].map(([day, items]) => {
        // Итог дня считаем по всему списку: последний показанный день может быть обрезан
        const spent = sum(real.filter(o => o.date === day));
        return (
          <section key={day} className="day">
            <div className="row"><b>{dayLabel(day, now)}</b>{spent > 0 && <span>−{money(spent)}</span>}</div>
            <div className="card">{items.map(o => <OpRow key={o.id} op={o} />)}</div>
          </section>
        );
      })}
      {list.length > limit && <button className="btn ghost" onClick={() => setLimit(limit + 60)}>{t('Показать ещё')}</button>}
      {!list.length && (ops.length
        ? <Blank icon="search" title={t('Ничего не нашлось')} text={t('Попробуйте другое слово или уберите фильтры.')}><button className="btn ghost" onClick={() => { setQ(''); setF(NONE); }}>{t('Сбросить всё')}</button></Blank>
        : <Blank icon="rows" title={t('Операций пока нет')} text={t('Загрузите выписку или запишите первую трату.')}><button className="btn" onClick={() => go('add')}>{t('Добавить')}</button></Blank>)}
      <Sheet open={open} onClose={() => setOpen(false)} title={t('Фильтры')}>
        <div className="stack"><span className="lab">{t('Что показать')}</span><Chips wrap label={t('Что показать')} value={f.kind} onPick={kind => setF({ kind })} items={[['all', t('Все')], ['out', t('Расходы')], ['in', t('Доходы')], ['off', t('Не считаются')]]} /></div>
        <div className="stack"><span className="lab">{t('Источник')}</span><Chips wrap label={t('Источник')} value={f.src} onPick={src => setF({ src })} items={[['all', t('Все')], ['kaspi', 'Kaspi'], ['halyk', 'Halyk'], ['cash', t('Наличные')]]} /></div>
        <div className="stack"><label htmlFor="f-month">{t('Месяц')}</label><select id="f-month" className="field pick" value={f.month} onChange={e => setF({ month: e.target.value, from: '', to: '' })}><option value="">{t('Все месяцы')}</option>{months.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}</select>
          <div className="two"><span><label htmlFor="f-from">{t('С даты')}</label><input id="f-from" className="field" type="date" max={f.to || now} value={f.from} onChange={e => setF({ from: e.target.value, month: '' })} /></span><span><label htmlFor="f-to">{t('По дату')}</label><input id="f-to" className="field" type="date" min={f.from || undefined} max={now} value={f.to} onChange={e => setF({ to: e.target.value, month: '' })} /></span></div></div>
        <div className="stack"><span className="lab">{t('Категории')}</span><div className="catgrid" role="group" aria-label={t('Категории')}>{(f.kind === 'in' ? IN : f.kind === 'all' ? [...OUT, ...IN] : OUT).filter(c => used.has(c.id)).map(({ id, name }) => <button key={id} aria-pressed={f.cats.includes(id)} onClick={() => setF({ cats: f.cats.includes(id) ? f.cats.filter(x => x !== id) : [...f.cats, id] })}><CatIcon id={id} s={40} />{t(name)}</button>)}</div></div>
        <div className="two"><button className="btn plain" onClick={() => { setQ(''); setF(NONE); }}>{t('Сбросить')}</button><button className="btn" onClick={() => setOpen(false)}>{t('Показать: {0}', list.length)}</button></div>
      </Sheet>
    </div>
  );
}
