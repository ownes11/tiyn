'use client';
import { useMemo } from 'react';
import { useData, useStore } from '../store';
import { Head, useMoney } from '../ui';
import { unknown, type Unknown } from '../../lib/review';
import { catsFor, cat } from '../../lib/categories';
import { dayMonth } from '../../lib/dates';
import { plural } from '../../lib/format';
import { show } from '../../lib/report';
import { t } from '../../lib/i18n';

const FAST = { out: ['food', 'cafe', 'transport', 'shop', 'home', 'health'], in: ['salary', 'side', 'people-in'] };
export function Review() {
  const { putOps, setProfile, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney();
  const list = useMemo(() => unknown(ops, profile.rules), [ops, profile.rules]);
  const set = (u: Unknown, c: string) => {
    const before = profile.rules;
    putOps(u.ops.map(o => ({ ...o, cat: c })));
    setProfile({ rules: { ...before, [u.key]: c } });
    say(`${show(u.title)}: ${t(cat(c).name).toLowerCase()}`, () => { putOps(u.ops); setProfile({ rules: before }); });
  };
  return (
    <div className="page">
      <Head title={t('Уточнить категории')} to="home" right={list.length ? <span className="badge">{list.length}</span> : undefined} />
      {!list.length ? <div className="card center"><b>{t('Всё разобрано')}</b><p className="muted">{t('У каждой операции из выписок есть категория. Поменять её можно, открыв операцию.')}</p></div>
        : <p className="muted">{t('По названию из выписки не понять, что это за место. Выберите категорию один раз, и Tiyn применит её ко всем таким операциям.')}</p>}
      {list.slice(0, 30).map(u => (
        <section className="card stack" key={u.key}>
          <div className="row"><span className="grow"><b>{show(u.title)}</b><small>{u.ops.length} {plural(u.ops.length, 'операция', 'операции', 'операций')}, {dayMonth(u.ops.reduce((a, o) => (o.date > a ? o.date : a), ''))}</small></span><b className={u.kind === 'in' ? 'sum in' : 'sum'}>{u.kind === 'in' ? '+' : '−'}{money(u.total)}</b></div>
          <div className="chips wrap">{FAST[u.kind].map(c => <button key={c} className="chip" onClick={() => set(u, c)}>{t(cat(c).name)}</button>)}</div>
          <select id={'cat-' + u.key} className="field pick" aria-label={t('Другая категория: {0}', u.title)} value="" onChange={e => set(u, e.target.value)}>
            <option value="" disabled>{t('Другая категория')}</option>{catsFor(u.kind).filter(c => !FAST[u.kind].includes(c.id)).map(c => <option key={c.id} value={c.id}>{c.id.startsWith('other') ? t('Оставить «Другое»') : t(c.name)}</option>)}</select>
        </section>
      ))}
      {list.length > 30 && <p className="muted">{t('Показаны 30 самых крупных. Остальные появятся, когда разберёте эти.')}</p>}
    </div>
  );
}
