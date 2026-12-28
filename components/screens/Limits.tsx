'use client';
import { useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Blank, CatIcon, Head, Icon, useMoney } from '../ui';
import { cat, OUT } from '../../lib/categories';
import { monthName, monthOf } from '../../lib/dates';
import { allowance, byKey, counted, inMonth, sum } from '../../lib/stats';
import { monthsText, suggestLimits, usual } from '../../lib/insights';
import { num, plural } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { Limits } from '../../lib/types';

const toNum = (s: string) => Number(s.replace(/\D/g, '').slice(0, 9));
export function LimitsScreen() {
  const { now, setProfile, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney();
  const lim = profile.limits, empty = !lim.total && !Object.keys(lim.cats).length;
  const [edit, setEdit] = useState<Limits | null>(null);
  const [extra, setExtra] = useState<string[]>([]);
  const list = inMonth(counted(ops), monthOf(now)), spent = sum(list), by = byKey(list, o => o.cat) as Record<string, number>;
  const hint = useMemo(() => suggestLimits(ops, now), [ops, now]), norm = useMemo(() => usual(ops, monthOf(now)) ?? {}, [ops, now]);
  const al = allowance(ops, lim, now), title = t('Лимиты: {0}', monthName(monthOf(now)).toLowerCase());
  const save = (l: Limits) => { const before = lim; setProfile({ limits: { total: l.total, cats: Object.fromEntries(Object.entries(l.cats).filter(x => x[1] > 0)) } }); setEdit(null); say(t('Лимиты сохранены'), () => setProfile({ limits: before })); };
  const clear = () => { const before = lim; setProfile({ limits: { total: 0, cats: {} } }); setEdit(null); setExtra([]); say(t('Лимиты убраны'), () => setProfile({ limits: before })); };
  const drop = !empty && <button className="textbtn red" onClick={clear}><Icon n="trash" s={20} />{t('Убрать все лимиты')}</button>;

  if (edit) {
    // Показываем только то, на что человек тратит или уже поставил лимит, остальное по кнопке
    const ids = OUT.map(c => c.id).filter(c => c !== 'debt' && c !== 'fee'), near = ids.filter(c => lim.cats[c] || edit.cats[c] || by[c] || norm[c] || extra.includes(c)).sort((a, b) => (norm[b] ?? by[b] ?? 0) - (norm[a] ?? by[a] ?? 0)), rest = ids.filter(c => !near.includes(c));
    const field = (id: string, v: number, on: (n: number) => void, label: string) => <span className="limedit"><input id={'lim-' + id} className="field" inputMode="numeric" placeholder={t('нет')} aria-label={label} value={v ? num(v) : ''} onChange={e => on(toNum(e.target.value))} />
      {v > 0 && <button className="ico" aria-label={t('Убрать лимит: {0}', label)} onClick={() => on(0)}><Icon n="x" s={16} /></button>}</span>;
    const cats = Object.values(edit.cats).reduce((s, x) => s + x, 0);
    return (
      <>
        <div className="page">
          <Head title={title} to="more" />
          {hint && <button className="way solo" onClick={() => setEdit({ total: hint.total, cats: { ...hint.cats } })}><span className="round"><Icon n="magic" s={22} /></span><span className="grow"><b>{t('Заполнить как обычно')}</b><small>{t('По тратам за {0}', monthsText(hint.from))}</small></span></button>}
          <section className="card limrow"><label htmlFor="lim-total"><b>{t('Общий лимит')}</b><small>{t('на весь месяц, ₸')}</small></label>{field('total', edit.total, total => setEdit({ ...edit, total }), t('Общий лимит'))}</section>
          {edit.total > 0 && cats > edit.total && <p className="verdict bad"><Icon n="warn" s={18} /><span>{t('Лимиты по категориям вместе больше общего: {0}', money(cats))}</span></p>}
          {near.length > 0 && <section className="card stack"><h2>{t('По категориям')}</h2>
            {near.map(c => <div className="limrow" key={c}><CatIcon id={c} s={40} /><label htmlFor={'lim-' + c}>{t(cat(c).name)}<small>{norm[c] ? t('обычно {0}', money(norm[c])) : by[c] ? t('сейчас {0}', money(by[c])) : ''}</small></label>{field(c, edit.cats[c] ?? 0, n => setEdit({ ...edit, cats: { ...edit.cats, [c]: n } }), t(cat(c).name))}</div>)}</section>}
          {rest.length > 0 && <div className="stack"><span className="lab">{t('Добавить категорию')}</span><div className="chips wrap">{rest.map(c => <button key={c} className="chip" onClick={() => setExtra([...extra, c])}><Icon n="plus" s={14} />{t(cat(c).name)}</button>)}</div></div>}
          {drop}
        </div>
        <div className="bar"><button className="btn" onClick={() => save(edit)}>{t('Сохранить лимиты')}</button></div>
      </>
    );
  }
  if (empty) return (
    <div className="page"><Head title={title} to="more" />
      <Blank icon="target" title={t('Лимитов пока нет')} text={t('С лимитом Tiyn каждый день говорит, сколько ещё можно потратить, и предупреждает заранее.')}>
        {hint && <><div className="note wide">{t('Обычно у вас уходит около {0} в месяц: посчитали за {1}.', money(hint.total), monthsText(hint.from))}</div><button className="btn" onClick={() => save(hint)}>{t('Поставить лимиты как обычно')}</button></>}
        <button className={hint ? 'btn ghost' : 'btn'} onClick={() => setEdit(lim)}>{t('Задать самому')}</button></Blank></div>
  );
  const rows = OUT.filter(c => lim.cats[c.id]).map(c => {
    const l = lim.cats[c.id], v = by[c.id] ?? 0, pct = Math.round((v / l) * 100);
    return { c, l, v, pct, st: v > l ? 'over' : pct >= 80 ? 'near' : 'fine' };
  }).sort((a, b) => b.pct - a.pct);
  const pct = lim.total ? (spent / lim.total) * 100 : 0;
  return (
    <div className="page">
      <Head title={title} to="more" right={<button className="chip" aria-label={t('Изменить')} onClick={() => setEdit(lim)}><Icon n="pencil" s={20} /><span>{t('Изменить')}</span></button>} />
      {al && <section className="hero vt-hero"><div className="row"><small>{al.today >= 0 ? t('Можно потратить сегодня') : t('Сегодня перерасход')}</small><small>{al.daysLeft === 1 ? t('последний день') : t('ещё {0} {1}', al.daysLeft, plural(al.daysLeft, 'день', 'дня', 'дней'))}</small></div>
        <strong>{money(Math.abs(al.today))}</strong>
        <div className={al.left < 0 ? 'track red' : 'track'}><i style={{ width: Math.min(100, pct) + '%' }} /></div>
        <div className="row"><span className="hint">{t('Потрачено {0} из {1}', money(spent), money(lim.total))}</span></div>
        {al.left < 0 && <p>{t('Лимит превышен на {0}', money(-al.left))}</p>}</section>}
      {rows.length > 0 && <section className="card">{rows.map(r => (
        <div className={'lim place ' + r.st} key={r.c.id}><span className="limrow wide"><CatIcon id={r.c.id} /><span className="grow"><span className="row"><b>{t(r.c.name)}</b><b className="sum">{money(r.v)}</b></span><span className="track" style={{ margin: '6px 0 4px' }}><i style={{ width: Math.min(100, r.pct) + '%' }} /></span>
          <span className="row"><small className="st">{r.st === 'over' ? t('Превышен на {0}', money(r.v - r.l)) : r.st === 'near' ? t('Использовано {0}%', r.pct) : t('Осталось {0}', money(r.l - r.v))}</small><small>{t('из {0}', money(r.l))}</small></span></span></span></div>
      ))}</section>}
      {!al && <p className="info"><Icon n="info" s={20} /><span>{t('Добавьте общий лимит, и Tiyn посчитает, сколько можно тратить в день.')}</span></p>}
      {drop}
    </div>
  );
}
