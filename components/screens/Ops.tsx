'use client';
import { useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Chips, go, Icon, OpRow, preset, useMoney } from '../ui';
import { dayLabel } from '../../lib/dates';
import { cat, SOURCES } from '../../lib/categories';
import { counted, sum } from '../../lib/stats';
import { show } from '../../lib/report';
import { t } from '../../lib/i18n';
import type { Op } from '../../lib/types';

type F = 'all' | 'kaspi' | 'halyk' | 'cash' | 'in' | 'off';
export function Ops() {
  const { now } = useStore();
  const { ops } = useData();
  const money = useMoney();
  const [f, setF] = useState<F>('all');
  const [q, setQ] = useState(() => { const x = preset.q; preset.q = ''; return x; });
  const [limit, setLimit] = useState(60);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return ops
      .filter(o => (f === 'all' || (f === 'in' ? o.kind === 'in' && !o.own : f === 'off' ? !!o.own || o.excluded : o.source === f)) && (!s || `${o.title} ${show(o.title)} ${t(cat(o.cat).name)} ${SOURCES[o.source]} ${o.note} ${o.raw ?? ''} ${o.items?.map(i => i.name).join(' ') ?? ''}`.toLowerCase().includes(s)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [ops, f, q]);
  const real = useMemo(() => { const ids = new Set(list.map(o => o.id)); return counted(ops).filter(o => ids.has(o.id)); }, [ops, list]);
  const days = new Map<string, Op[]>();
  for (const o of list.slice(0, limit)) days.set(o.date, [...(days.get(o.date) ?? []), o]);
  const reset = () => setLimit(60);

  return (
    <div className="page">
      <h1>{t('Операции')}</h1>
      <div className="search"><Icon n="search" s={18} /><input id="search" type="search" aria-label={t('Поиск')} placeholder={t('Magnum, такси, кафе…')} value={q} onChange={e => { setQ(e.target.value); reset(); }} /></div>
      <Chips label={t('Источник')} value={f} onPick={v => { setF(v); reset(); }} items={[['all', t('Все')], ['kaspi', 'Kaspi'], ['halyk', 'Halyk'], ['cash', t('Наличные')], ['in', t('Доходы')], ['off', t('Не считаются')]]} />
      {q.trim() && list.length > 0 && <p className="muted small">{t('Нашлось: {0}. Потрачено {1}, получено {2}.', list.length, money(sum(real)), money(sum(real, 'in')))}</p>}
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
      {!list.length && <div className="card center"><b>{ops.length ? t('Ничего не нашлось') : t('Операций пока нет')}</b>
        <p className="muted">{ops.length ? t('Попробуйте другое слово или фильтр.') : t('Загрузите выписку или запишите первую трату.')}</p>
        {!ops.length && <button className="btn" onClick={() => go('add')}>{t('Добавить')}</button>}</div>}
    </div>
  );
}
