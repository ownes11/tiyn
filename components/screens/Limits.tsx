'use client';
import { useState } from 'react';
import { useData, useStore } from '../store';
import { Head, useMoney } from '../ui';
import { OUT } from '../../lib/categories';
import { monthOf, MONTHS } from '../../lib/dates';
import { allowance, byKey, counted, inMonth, sum } from '../../lib/stats';
import { num, plural } from '../../lib/format';
import type { Limits } from '../../lib/types';

export function LimitsScreen() {
  const { now, setProfile, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney();
  const lim = profile.limits;
  const [edit, setEdit] = useState<Limits | null>(!lim.total && !Object.keys(lim.cats).length ? lim : null);
  const list = inMonth(counted(ops), monthOf(now)), spent = sum(list), by = byKey(list, o => o.cat) as Record<string, number>;
  const al = allowance(ops, lim, now);
  const title = 'Лимиты на ' + MONTHS[Number(now.slice(5, 7)) - 1].toLowerCase();
  const toNum = (s: string) => Number(s.replace(/\D/g, '').slice(0, 9));

  if (edit) {
    const input = (id: string, name: string, v: number, on: (n: number) => void) => (
      <div className="limrow" key={id}><label htmlFor={'lim-' + id}>{name}{by[id] ? <small>сейчас {money(by[id])}</small> : null}</label><input id={'lim-' + id} className="field" inputMode="numeric" placeholder="нет" value={v ? num(v) : ''} onChange={e => on(toNum(e.target.value))} /></div>
    );
    return (
      <>
        <div className="page withbar">
          <Head title={title} to="home" />
          <section className="card stack">{input('total', 'Общий лимит, ₸', edit.total, total => setEdit({ ...edit, total }))}</section>
          <section className="card stack"><h2>По категориям, ₸</h2>{OUT.map(c => input(c.id, c.name, edit.cats[c.id] ?? 0, n => setEdit({ ...edit, cats: { ...edit.cats, [c.id]: n } })))}</section>
          <p className="muted">Пустое поле значит, что лимита нет.</p>
        </div>
        <div className="bar"><button className="btn" onClick={() => { setProfile({ limits: { total: edit.total, cats: Object.fromEntries(Object.entries(edit.cats).filter(x => x[1] > 0)) } }); setEdit(null); say('Лимиты сохранены'); }}>Сохранить лимиты</button></div>
      </>
    );
  }
  const rows = OUT.filter(c => lim.cats[c.id]).map(c => {
    const l = lim.cats[c.id], v = by[c.id] ?? 0, pct = Math.round((v / l) * 100);
    return { c, l, v, pct, st: v > l ? 'over' : pct >= 80 ? 'near' : 'fine' };
  }).sort((a, b) => b.pct - a.pct);
  const pct = lim.total ? (spent / lim.total) * 100 : 0;
  return (
    <div className="page">
      <Head title={title} to="home" right={<button className="chip" onClick={() => setEdit(lim)}>Изменить</button>} />
      {al ? <section className="hero"><div className="row"><small>Общий лимит</small><small>{al.daysLeft === 1 ? 'последний день' : `ещё ${al.daysLeft} ${plural(al.daysLeft, 'день', 'дня', 'дней')}`}</small></div>
        <div><strong className="mid">{money(spent)}</strong><p>из {money(lim.total)}</p></div>
        <div className={al.left < 0 ? 'track red' : 'track'}><i style={{ width: Math.min(100, pct) + '%' }} /></div>
        <p>{al.left < 0 ? `Лимит превышен на ${money(-al.left)}` : al.today >= 0 ? `Сегодня можно потратить ещё ${money(al.today)}` : `Сегодня потрачено больше дневной нормы на ${money(-al.today)}`}</p></section>
        : <div className="card center"><b>Общего лимита нет</b><p className="muted">С ним приложение посчитает, сколько можно тратить в день.</p></div>}
      {rows.map(r => (
        <div className={'card lim ' + r.st} key={r.c.id}><div className="row"><b>{r.c.name}</b><b>{money(r.v)}</b></div>
          <div className="row"><small className="st">{r.st === 'over' ? `Превышен на ${money(r.v - r.l)}` : r.st === 'near' ? `Использовано ${r.pct}%` : `Осталось ${money(r.l - r.v)}`}</small><small>из {money(r.l)}</small></div>
          <div className="track"><i style={{ width: Math.min(100, r.pct) + '%' }} /></div></div>
      ))}
    </div>
  );
}
