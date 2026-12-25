'use client';
import { useMemo } from 'react';
import { newId, useData, useDraft, useStore } from '../store';
import { Chips, go, Icon } from '../ui';
import { parseQuick } from '../../lib/quick';
import { catsFor, SOURCES } from '../../lib/categories';
import { plural, tenge } from '../../lib/format';
import type { Source } from '../../lib/types';

interface Q { text: string; source: Source; cats: Record<number, string> }
export function Add() {
  const { now, putOps, deleteOps, say } = useStore();
  const { profile } = useData();
  const [d, set, clear] = useDraft<Q>('quick', { text: '', source: 'cash', cats: {} });
  const found = useMemo(() => parseQuick(d.text, profile.rules).map((x, i) => ({ ...x, cat: d.cats[i] && catsFor(x.kind).some(c => c.id === d.cats[i]) ? d.cats[i] : x.cat })), [d, profile.rules]);
  const save = () => {
    const ops = found.map((x, i) => ({ ...x, id: newId() + i, source: d.source, date: now, note: '', excluded: false, createdAt: Date.now() + i }));
    putOps(ops);
    clear();
    const n = ops.length;
    say(n === 1 ? 'Записали' : `Записали ${n} ${plural(n, 'операцию', 'операции', 'операций')}`, () => { deleteOps(ops.map(o => o.id)); say('Отменили'); }, 'Отменить');
    go('home');
  };
  return (
    <div className="page">
      <h1>Добавить</h1>
      <section className="card stack">
        <label htmlFor="quick"><b>Напишите, на что потратили</b></label>
        <textarea id="quick" className="field" rows={2} placeholder="такси 1500 и шаурма 1200" value={d.text} onChange={e => set({ ...d, text: e.target.value, cats: {} })} />
        {!d.text.trim() && <small>Можно несколько трат сразу. Надиктовать можно микрофоном на клавиатуре телефона.</small>}
        {d.text.trim() && !found.length && <small>Допишите сумму, например «кофе 900»</small>}
        {found.map((x, i) => (
          <div className="found" key={i}>
            <span className="grow"><b>{x.title}</b>
              <select id={'fcat-' + i} aria-label={'Категория: ' + x.title} value={x.cat} onChange={e => set({ ...d, cats: { ...d.cats, [i]: e.target.value } })}>{catsFor(x.kind).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></span>
            <span className={x.kind === 'in' ? 'sum in' : 'sum'}>{x.kind === 'in' ? '+' : '−'}{tenge(x.amount)}</span>
          </div>
        ))}
        {found.length > 0 && <>
          <Chips label="Откуда деньги" value={d.source} onPick={source => set({ ...d, source })} items={Object.entries(SOURCES) as [Source, string][]} />
          <button className="btn" onClick={save}>{found.length === 1 ? 'Записать на сегодня' : `Записать все ${found.length} на сегодня`}</button></>}
      </section>

      <a className="way" href="#manual"><span className="round g"><Icon n="cash" /></span><span className="grow"><b>Ввести по полям</b><small>Расход или доход, калькулятор, другая дата</small></span><Icon n="right" s={18} /></a>
      <h2 className="sub">Появится на следующих этапах</h2>
      <div className="way off"><span className="round b"><Icon n="file" /></span><span className="grow"><b>Выписка из банка (PDF)</b><small>Kaspi и Halyk, все операции за период</small></span></div>
      <div className="way off"><span className="round"><Icon n="qr" /></span><span className="grow"><b>Чек</b><small>По QR-коду или фотографии</small></span></div>
    </div>
  );
}
