'use client';
import { useMemo, useState } from 'react';
import { newId, useData, useStore } from '../store';
import { go, Head, Icon, useMoney } from '../ui';
import { cashLeft } from '../../lib/stats';
import { cat, SOURCES } from '../../lib/categories';
import { dayMonth, dayShort } from '../../lib/dates';
import { num } from '../../lib/format';
import { show } from '../../lib/report';
import { t } from '../../lib/i18n';
import type { Op } from '../../lib/types';

const FAST = ['food', 'market', 'cafe', 'transport', 'home', 'gift', 'family', 'other'];
/** Без id — список снятий, с id — разбор одного снятия */
export function Cash({ id }: { id: string }) {
  const { now, putOps, deleteOps, say } = useStore();
  const { ops } = useData();
  const money = useMoney();
  const [c, setC] = useState('food');
  const [sum, setSum] = useState(0);
  const wallets = useMemo(() => cashLeft(ops), [ops]);
  const op = ops.find(o => o.id === id), w = op && wallets.get(op.id);

  if (!op || !w) {
    const list = ops.filter(o => wallets.has(o.id)).sort((a, b) => b.date.localeCompare(a.date));
    return (
      <div className="page"><Head title={t('Наличные')} to="home" />
        <p className="muted">{t('Снятые деньги считаются тратой, пока вы не запишете, на что они ушли. Дважды одно и то же не посчитаем.')}</p>
        {list.map(o => { const x = wallets.get(o.id)!; return <a className="way" key={o.id} href={'#cash-' + o.id}><span className="round y"><Icon n="cash" s={22} /></span><span className="grow"><b>{money(o.amount)}</b><small>{SOURCES[o.source]}, {dayShort(o.date, now)} · {x.left < 1 ? t('разобрано') : t('осталось разобрать {0}', money(x.left))}</small></span><Icon n="right" s={18} /></a>; })}
        {!list.length && <div className="card center"><b>{t('Снятий наличных пока нет')}</b><p className="muted">{t('Они появятся после загрузки выписки.')}</p></div>}</div>
    );
  }
  const used = op.amount - w.left;
  const add = () => {
    const x: Op = { id: newId(), kind: 'out', title: cat(c).name, amount: sum, cat: c, source: 'cash', date: op.date, note: '', excluded: false, createdAt: Date.now(), wallet: op.id };
    putOps([x]); setSum(0);
    say(t('Записали'), () => deleteOps([x.id]), t('Отменить'));
  };
  return (
    <>
      <div className="page withbar">
        <Head title={t('Куда ушли наличные')} to="cash" />
        <section className="card stack"><small>{t('Снятие')} · {SOURCES[op.source]} · {dayMonth(op.date)}</small><b className="huge">{money(op.amount)}</b>
          <div className="track gold"><i style={{ width: (used / op.amount) * 100 + '%' }} /></div><div className="row"><small>{t('Разобрано {0}', money(used))}</small><small>{t('Осталось {0}', money(w.left))}</small></div></section>
        {w.spent.length > 0 && <section className="card">{w.spent.map((x, i) => <a className="place" key={i} href={'#edit-' + x.op.id}><span className="grow">{show(x.op.title)}<small>{t(cat(x.op.cat).name)} · {dayMonth(x.op.date)}</small></span><b>{money(x.sum)}</b></a>)}</section>}
        {w.left >= 1 && <section className="card stack"><h2>{t('Добавить трату из этих денег')}</h2>
          <div className="chips wrap" role="group" aria-label={t('Категория')}>{FAST.map(k => <button key={k} className="chip" aria-pressed={c === k} onClick={() => setC(k)}>{t(cat(k).name)}</button>)}</div>
          <label htmlFor="c-sum">{t('Сумма')}, ₸</label><div className="inline"><input id="c-sum" className="field" inputMode="numeric" value={sum ? num(sum) : ''} onChange={e => setSum(Math.min(Math.round(w.left), Number(e.target.value.replace(/\D/g, '').slice(0, 9))))} /><button className="btn" disabled={!sum} onClick={add}>{t('Добавить')}</button></div>
          <button className="textbtn" onClick={() => setSum(Math.round(w.left))}>{t('Всё, что осталось')}</button></section>}
        <p className="note">{w.left >= 1 ? t('Неразобранный остаток пока считается как «Снятие наличных».') : t('Готово: все наличные разобраны по категориям.')}</p>
      </div>
      <div className="bar"><button className="btn" onClick={() => go('home')}>{t('Готово')}</button></div>
    </>
  );
}
