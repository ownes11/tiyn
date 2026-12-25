'use client';
import { useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Chips, go, Icon, OpRow, useMoney } from '../ui';
import { dayLabel } from '../../lib/dates';
import { cat, SOURCES } from '../../lib/categories';
import { sum } from '../../lib/stats';
import type { Op } from '../../lib/types';

type F = 'all' | 'kaspi' | 'halyk' | 'cash' | 'in';
export function Ops() {
  const { now } = useStore();
  const { ops } = useData();
  const money = useMoney();
  const [f, setF] = useState<F>('all');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(60);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return ops
      .filter(o => (f === 'all' || (f === 'in' ? o.kind === 'in' : o.source === f)) && (!s || `${o.title} ${cat(o.cat).name} ${SOURCES[o.source]} ${o.note}`.toLowerCase().includes(s)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [ops, f, q]);
  const days = new Map<string, Op[]>();
  for (const o of list.slice(0, limit)) days.set(o.date, [...(days.get(o.date) ?? []), o]);
  const reset = () => setLimit(60);

  return (
    <div className="page">
      <h1>Операции</h1>
      <div className="search"><Icon n="search" s={18} /><input id="search" type="search" aria-label="Поиск" placeholder="Magnum, такси, кафе…" value={q} onChange={e => { setQ(e.target.value); reset(); }} /></div>
      <Chips label="Источник" value={f} onPick={v => { setF(v); reset(); }} items={[['all', 'Все'], ['kaspi', 'Kaspi'], ['halyk', 'Halyk'], ['cash', 'Наличные'], ['in', 'Доходы']]} />
      {[...days].map(([day, items]) => {
        // Итог дня считаем по всему списку: последний показанный день может быть обрезан
        const all = list.filter(o => o.date === day), spent = sum(all);
        return (
          <section key={day} className="day">
            <div className="row"><b>{dayLabel(day, now)}</b>{spent > 0 && <span>−{money(spent)}</span>}</div>
            <div className="card">{items.map(o => <OpRow key={o.id} op={o} />)}</div>
          </section>
        );
      })}
      {list.length > limit && <button className="btn ghost" onClick={() => setLimit(limit + 60)}>Показать ещё</button>}
      {!list.length && <div className="card center"><b>{ops.length ? 'Ничего не нашлось' : 'Операций пока нет'}</b>
        <p className="muted">{ops.length ? 'Попробуйте другое слово или фильтр.' : 'Запишите первую трату, это займёт несколько секунд.'}</p>
        {!ops.length && <button className="btn" onClick={() => go('add')}>Добавить трату</button>}</div>}
    </div>
  );
}
