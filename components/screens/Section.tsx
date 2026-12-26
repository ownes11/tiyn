'use client';
import { useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Blank, CatIcon, Chips, go, Head, Icon, openOps, Rank, Roll, Sheet, useMoney, Way } from '../ui';
import { cat } from '../../lib/categories';
import { addMonths, monthLabel, monthOf, monthShort } from '../../lib/dates';
import { num, plural } from '../../lib/format';
import { lastMonth } from '../../lib/insights';
import { counted } from '../../lib/stats';
import { show } from '../../lib/report';
import { choices, mark, relativeOf, RELATIVES, section, unmark, whoKey, type Pick, type SectionId } from '../../lib/section';
import { t } from '../../lib/i18n';
import type { Op, Relative } from '../../lib/types';

const TEXT = {
  family: {
    title: 'Семья', about: 'Переводы мужу, жене, детям, родителям и другим близким.', add: 'Отметить близких',
    pick: 'Кто из них ваша семья? Отметьте один раз, и все переводы этому человеку, прошлые и новые, попадут сюда.',
    none: 'Близкие пока не отмечены', how: 'В выписке банк пишет только имя. Покажите, кто из получателей ваша семья, и здесь появится, сколько уходит каждому.', empty: 'За этот месяц семье вы не переводили',
  },
  work: {
    title: 'Работа', about: 'Коворкинг, реклама, инструменты, командировки, оплата помощникам.', add: 'Отметить рабочие траты',
    pick: 'За что вы платите для работы? Отметьте места и людей, и все такие траты, прошлые и новые, попадут сюда.',
    none: 'Рабочих трат пока нет', how: 'Покажите, какие места и переводы относятся к работе, и здесь появится, сколько она вам стоит.', empty: 'За этот месяц рабочих трат нет',
  },
} as const;

/** Кем приходится человек. Выбор запоминается по имени */
export function RelativePick({ title }: { title: string }) {
  const { setProfile } = useStore(), { profile } = useData(), k = whoKey(title);
  const pick = (r: Relative) => { const { [k]: old, ...rest } = profile.family; setProfile({ family: old === r ? rest : { ...rest, [k]: r } }); };
  return <Chips wrap label={t('Кем приходится')} value={relativeOf(title, profile.family) ?? ''} onPick={r => r && pick(r)} items={RELATIVES.map(([id, name]) => [id, t(name)] as [Relative | '', string])} />;
}

export function SectionScreen({ id }: { id: SectionId }) {
  const { now, putOps, setProfile, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney(), text = TEXT[id];
  const latest = (list: Op[]) => lastMonth(counted(list).filter(o => o.cat === id), now);
  // Открываем последний месяц, где в разделе что-то есть: иначе редкие переводы выглядели бы пустой страницей
  const [m, setM] = useState(() => latest(ops)), [open, setOpen] = useState(false), [q, setQ] = useState('');
  const [end, setEnd] = useState(m), first = useMemo(() => ops.reduce((a, o) => (o.date < a ? o.date : a), now).slice(0, 7), [ops, now]);
  const v = useMemo(() => section(ops, id, m, end), [ops, id, m, end]);
  // Столбцы сдвигаются, только когда выбранный месяц выходит за край
  const step = (n: number) => { const x = addMonths(m, n); setM(x); setEnd(x > end ? x : x < addMonths(end, -5) ? addMonths(x, 5) : end); };
  // Порядок в списке не меняется, пока он открыт: иначе строка убежала бы из-под пальца
  const [order, setOrder] = useState<string[]>([]);
  const all = useMemo(() => choices(ops, id), [ops, id]), any = all.some(x => x.on);
  const shown = useMemo(() => { const at = new Map(order.map((k, i) => [k, i])); return [...all].sort((a, b) => (at.get(a.key) ?? 1e9) - (at.get(b.key) ?? 1e9)); }, [all, order]);
  const found = shown.filter(x => show(x.name).toLowerCase().includes(q.trim().toLowerCase()));
  const start = () => { setOrder(all.map(x => x.key)); setQ(''); setOpen(true); };
  const toggle = (x: Pick) => { const r = x.on ? unmark(ops, profile.rules, x.key, id) : mark(ops, profile.rules, x.key, id); putOps(r.ops); setProfile({ rules: r.rules }); };
  const done = () => { setOpen(false); if (!v.total) { const x = latest(ops); setM(x); setEnd(x); } };
  const manual = () => {
    try { sessionStorage.setItem('tiyn:draft:new', JSON.stringify({ kind: 'out', cat: id, picked: true })); } catch { /* откроется пустая форма */ }
    go('manual');
  };
  const max = Math.max(1, ...v.bars.map(b => b.total)), top = v.lines[0]?.total || 1;
  const role = (title: string) => { const r = id === 'family' ? relativeOf(title, profile.family) : undefined; return r && t(RELATIVES.find(x => x[0] === r)![1]); };

  return (
    <div className="page">
      <Head title={t(text.title)} to="more" />
      <p className="muted">{t(text.about)}</p>
      {!any ? <Blank icon={id === 'family' ? 'heart' : 'work'} title={t(text.none)} text={t(text.how)}>
        {all.length ? <button className="btn" onClick={start}>{t(text.add)}</button> : <button className="btn" onClick={() => go('upload')}>{t('Загрузить выписки')}</button>}
        <button className="btn ghost" onClick={manual}>{t('Записать вручную')}</button></Blank> : <>
        <div className="period"><button className="ico" disabled={m <= first} onClick={() => step(-1)} aria-label={t('Предыдущий период')}><Icon n="left" s={18} /></button><b aria-live="polite">{monthLabel(m)}</b><button className="ico" disabled={m >= monthOf(now)} onClick={() => step(1)} aria-label={t('Следующий период')}><Icon n="right" s={18} /></button></div>
        <section className="card">
          <div className="row"><span><small>{t('Потрачено')}</small><b className="huge"><Roll to={v.total} /></b></span><span className="right"><small>{t('Из всех трат')}</small><b className="big">{v.share > 0 && v.share < 1 ? '<1' : Math.round(v.share)}%</b></span></div>
          <div className="bars low">{v.bars.map((b, i) => <button key={b.month} className={b.month === m ? 'on' : ''} aria-pressed={b.month === m} aria-label={`${monthLabel(b.month)}: ${money(b.total)}`} onClick={() => setM(b.month)}>
            <small>{profile.hideSums || !b.total ? '' : b.total < 9950 ? (b.total / 1000).toFixed(1).replace('.', ',').replace(',0', '') : num(b.total / 1000)}</small><i style={{ '--k': i, height: b.total ? Math.max(4, (b.total / max) * 64) : 2 } as React.CSSProperties} /><span>{monthShort(b.month)}</span></button>)}</div>
          <small>{t('Суммы над столбцами в тысячах тенге')}</small>
        </section>
        <div className="two"><div className="card tile"><small>{t('За {0} год', m.slice(0, 4))}</small><b>{money(v.year)}</b></div>
          {id === 'family' ? <div className="card tile"><small>{t('Прислали вам')}</small><b className="in">{money(v.back)}</b></div> : <div className="card tile"><small>{t('Мест и людей')}</small><b>{v.lines.length}</b></div>}</div>
        <section className="card"><h2>{t(id === 'family' ? 'Кому' : 'На что')}</h2>
          {v.lines.map(x => <Rank key={x.key} id={id} title={show(x.name)} sum={money(x.total)} part={x.total / top} onClick={() => openOps(id === 'work' ? { q: x.name, month: m, cat: id } : { q: x.name, month: m })}
            hint={[role(x.name), x.count ? `${x.count} ${plural(x.count, 'операция', 'операции', 'операций')}` : '', x.back ? t('обратно {0}', money(x.back)) : ''].filter(Boolean).join(', ')} />)}
          {!v.lines.length && <p className="muted">{t(text.empty)}</p>}</section>
        <button className="btn" onClick={start}><Icon n="plus" s={18} />{t(text.add)}</button>
        <button className="btn ghost" onClick={manual}>{t('Записать вручную')}</button>
        <Way solo to="limits" icon="target" title={t('Поставить лимит')} hint={t('Tiyn предупредит, когда раздел подойдёт к лимиту')} />
      </>}
      {id === 'work' && <p className="info"><Icon n="info" s={20} /><span>{t('Если рабочей была одна покупка, откройте её в операциях и выберите категорию «Работа».')}</span></p>}
      <Sheet open={open} onClose={done} title={t(text.add)}>
        <p className="muted">{t(text.pick)}</p>
        {all.length > 8 && <label className="search"><Icon n="search" s={18} /><input id="sec-q" value={q} placeholder={t('Найти по названию')} aria-label={t('Найти по названию')} onChange={e => setQ(e.target.value)} /></label>}
        <div className="group">{found.slice(0, 60).map(x => (
          <div key={x.key} className="pickrow"><button className="place" role="checkbox" aria-checked={x.on} onClick={() => toggle(x)}><CatIcon id={x.cat} s={38} /><span className="grow">{show(x.name)}<small>{x.count} {plural(x.count, 'операция', 'операции', 'операций')}, {money(x.total)}{!x.on && x.cat !== 'transfer' && ', ' + t(cat(x.cat).name).toLowerCase()}</small></span><span className={x.on ? 'tick on' : 'tick'}>{x.on && <Icon n="check" s={16} />}</span></button>
            {id === 'family' && x.on && <RelativePick title={x.name} />}</div>))}
          {!found.length && <p className="muted">{t('Ничего не нашли')}</p>}</div>
        <button className="btn" onClick={done}>{t('Готово')}</button>
      </Sheet>
    </div>
  );
}
