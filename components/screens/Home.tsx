'use client';
import { useState } from 'react';
import { useData, useStore } from '../store';
import { Coin, go, Icon, OpRow, useMoney } from '../ui';
import { addMonths, dayShort, monthLabel, monthOf, MONTHS_GEN } from '../../lib/dates';
import { allowance, bySource, counted, delta, inMonth, sum } from '../../lib/stats';
import { cat } from '../../lib/categories';
import { demoLimits, demoOps } from '../../lib/demo';

const PREV = ['январём', 'февралём', 'мартом', 'апрелем', 'маем', 'июнем', 'июлем', 'августом', 'сентябрём', 'октябрём', 'ноябрём', 'декабрём'];

export function useDemo() {
  const { now, data, putOps, setProfile, say } = useStore();
  return () => {
    putOps(demoOps(now));
    if (!data!.profile.limits.total) setProfile({ limits: demoLimits });
    say('Добавили выдуманные операции за 4 месяца');
  };
}

export function Home() {
  const { now, setProfile } = useStore();
  const { profile, ops } = useData();
  const money = useMoney(), demo = useDemo();
  const [month, setMonth] = useState<string | null>(null);
  const m = month ?? monthOf(now);
  const first = ops.reduce((a, o) => (o.date < a ? o.date : a), now).slice(0, 7);

  const hello = (
    <header className="hello">
      <a href="#profile" aria-label="Профиль"><Coin>{profile.name.charAt(0)}</Coin><span><small>Сәлем,</small><b>{profile.name}</b></span></a>
    </header>
  );

  if (!ops.length) return (
    <div className="page">
      {hello}
      <h1>Начнём с данных</h1>
      <section className="empty"><small>Потрачено за месяц</small><strong>— ₸</strong><p>Добавьте первую трату, и здесь появится картина ваших расходов.</p></section>
      <button className="btn" onClick={() => go('add')}>Добавить трату</button>
      <button className="btn ghost" onClick={demo}>Посмотреть на выдуманных данных</button>
      <p className="info"><Icon n="lock" s={18} /><span>Tiyn не просит пароли от банков. Выдуманные данные можно убрать в профиле одной кнопкой.</span></p>
    </div>
  );

  const list = counted(inMonth(ops, m)), d = delta(ops, m, now), src = bySource(list), income = sum(list, 'in');
  const cur = m === monthOf(now), lim = profile.limits, al = allowance(ops, lim, now);
  const pct = lim.total ? Math.round((d.cur / lim.total) * 100) : 0;
  const card = src.kaspi + src.halyk;
  const latest = inMonth(ops, m).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 5);
  const over = cur ? Object.entries(lim.cats).map(([c, l]) => ({ c, l, v: sum(list.filter(o => o.cat === c)) })).filter(x => x.l > 0 && x.v > x.l) : [];
  const word = d.pct === null ? 'Сравнивать пока не с чем'
    : d.partial ? (d.pct === 0 ? 'Столько же' : `На ${Math.abs(d.pct)}% ${d.pct > 0 ? 'больше' : 'меньше'}`) + `, чем за 1–${d.day} ${MONTHS_GEN[Number(d.prev.slice(5)) - 1]}`
      : d.pct === 0 ? `Как в прошлом месяце` : `На ${Math.abs(d.pct)}% ${d.pct > 0 ? 'больше' : 'меньше'} по сравнению с ${PREV[Number(d.prev.slice(5)) - 1]}`;

  return (
    <div className="page">
      {hello}
      <section className="hero">
        <div className="row">
          <div className="months">
            <button className="ico" disabled={m <= first} onClick={() => setMonth(addMonths(m, -1))} aria-label="Предыдущий месяц"><Icon n="left" s={18} w={2.5} /></button>
            <span aria-live="polite">{monthLabel(m)}</span>
            <button className="ico" disabled={cur} onClick={() => setMonth(addMonths(m, 1))} aria-label="Следующий месяц"><Icon n="right" s={18} w={2.5} /></button>
          </div>
          <button className="pill" aria-pressed={profile.hideSums} onClick={() => setProfile({ hideSums: !profile.hideSums })}><Icon n="eye" s={16} />{profile.hideSums ? 'Показать' : 'Скрыть'}</button>
        </div>
        <div><small>Потрачено</small><strong>{money(d.cur)}</strong><p>{word}</p></div>
        <div>
          <div className="split" aria-hidden="true">{card > 0 && <i style={{ flexGrow: card }} />}{src.cash > 0 && <i className="y" style={{ flexGrow: src.cash }} />}</div>
          <dl><div><dt>Kaspi</dt><dd>{money(src.kaspi)}</dd></div><div><dt>Halyk</dt><dd>{money(src.halyk)}</dd></div><div className="y"><dt>Наличные</dt><dd>{money(src.cash)}</dd></div></dl>
        </div>
        <a className="today" href="#limits">
          {!lim.total ? <><span className="grow"><small>Лимит на месяц</small><b>Задать лимит</b></span><Icon n="right" s={18} /></> : <>
            <span className="grow"><small>{cur ? (al!.today >= 0 ? 'Можно сегодня' : 'Сегодня перерасход') : 'Итог месяца'}</small>
              <b className={cur ? (al!.today >= 0 ? 'ok' : 'warn') : pct <= 100 ? 'ok' : 'warn'}>{cur ? money(Math.abs(al!.today)) : pct <= 100 ? 'В лимите' : 'Лимит превышен'}</b></span>
            <span className={pct >= 80 ? 'meter warn' : 'meter ok'}><small>Лимит {pct}%</small><span><i style={{ width: Math.min(100, pct) + '%' }} /></span></span></>}
        </a>
      </section>

      {over.length > 0 && <a className="alert" href="#limits"><Coin size={36}>!</Coin><span className="grow"><b>Лимит превышен: {over.map(x => cat(x.c).name.toLowerCase()).join(', ')}</b><small>Посмотреть лимиты по категориям</small></span><Icon n="right" s={18} /></a>}

      <div className="two">
        <div className="card tile"><small>Доходы за месяц</small><b className="in">{money(income)}</b></div>
        <div className="card tile"><small>{income >= d.cur ? 'Осталось' : 'Потрачено сверх дохода'}</small><b>{money(Math.abs(income - d.cur))}</b></div>
      </div>

      <section className="card">
        <div className="row"><h2>{cur ? 'Последние операции' : 'Операции в конце месяца'}</h2><a className="link" href="#ops">Все</a></div>
        {latest.map(o => <OpRow key={o.id} op={o} meta={dayShort(o.date, now)} />)}
        {!latest.length && <p className="muted">В этом месяце операций ещё нет.</p>}
      </section>
    </div>
  );
}
