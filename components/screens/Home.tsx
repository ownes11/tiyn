'use client';
import { useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Coin, Icon, OpRow, useMoney } from '../ui';
import { addMonths, dayShort, monthLabel, monthOf } from '../../lib/dates';
import { allowance, bySource, counted, delta, inMonth, sum } from '../../lib/stats';
import { alerts } from '../../lib/alerts';
import { unknown } from '../../lib/review';
import { cat } from '../../lib/categories';
import { versus } from '../../lib/report';
import { demoLimits, demoOps } from '../../lib/demo';
import { t } from '../../lib/i18n';

export function useDemo() {
  const { now, data, putOps, setProfile, say } = useStore();
  return () => {
    putOps(demoOps(now));
    if (!data!.profile.limits.total) setProfile({ limits: demoLimits });
    say(t('Добавили выдуманные операции за 4 месяца'));
  };
}

export function Home() {
  const { now, setProfile } = useStore();
  const { profile, ops } = useData();
  const money = useMoney(), demo = useDemo();
  const [month, setMonth] = useState<string | null>(null);
  const news = useMemo(() => alerts(ops, profile, now).filter(a => !profile.seen.includes(a.id)).length, [ops, profile, now]);
  const check = useMemo(() => unknown(ops, profile.rules).length, [ops, profile.rules]);
  const first = ops.reduce((a, o) => (o.date < a ? o.date : a), now).slice(0, 7);
  // Пока в новом месяце пусто, показываем последний месяц с данными
  const last = ops.reduce((a, o) => (o.date > a ? o.date : a), '').slice(0, 7);
  const m = month ?? (last && last < monthOf(now) ? last : monthOf(now));

  const hello = (
    <header className="hello row">
      <a href="#profile" aria-label={t('Профиль')}><Coin>{profile.name.charAt(0)}</Coin><span><small>Сәлем,</small><b>{profile.name}</b></span></a>
      <a className="bell" href="#alerts" aria-label={t('Уведомления') + (news ? ': ' + news : '')}><Icon n="bell" />{news > 0 && <i>{news}</i>}</a>
    </header>
  );

  if (!ops.length) return (
    <div className="page">
      {hello}
      <h1>{t('Начнём с данных')}</h1>
      <section className="empty"><small>{t('Потрачено за месяц')}</small><strong>— ₸</strong><p>{t('Загрузите выписку или запишите трату, и здесь появится картина ваших расходов.')}</p></section>
      {([['upload', 'Загрузите выписки Kaspi и Halyk', 'Сразу появятся все операции и полный разбор месяца'], ['receipt', 'Добавьте чек', 'QR-код или фото, если платили наличными'], ['add', 'Запишите наличные', 'Одной строкой: «такси 1500 и шаурма 1200»']] as const).map(([to, a, b], i) => (
        <a className={i ? 'way' : 'way main'} href={'#' + to} key={to}><span className="step">{i + 1}</span><span className="grow"><b>{t(a)}</b><small>{t(b)}</small></span><Icon n="right" s={18} /></a>
      ))}
      <button className="btn ghost" onClick={demo}>{t('Посмотреть на выдуманных данных')}</button>
      <p className="info"><Icon n="lock" s={18} /><span>{t('Tiyn не просит пароли от банков. Выписку вы скачиваете сами, она читается на этом устройстве.')}</span></p>
    </div>
  );

  const list = inMonth(counted(ops), m), d = delta(ops, m, now), src = bySource(list), income = sum(list, 'in');
  const cur = m === monthOf(now), lim = profile.limits, al = allowance(ops, lim, now);
  const pct = lim.total ? Math.round((d.cur / lim.total) * 100) : 0;
  const card = src.kaspi + src.halyk;
  const latest = inMonth(ops, m).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 5);
  const over = cur ? Object.entries(lim.cats).map(([c, l]) => ({ c, l, v: sum(list.filter(o => o.cat === c)) })).filter(x => x.l > 0 && x.v > x.l) : [];

  return (
    <div className="page">
      {hello}
      <section className="hero">
        <div className="row">
          <div className="months">
            <button className="ico" disabled={m <= first} onClick={() => setMonth(addMonths(m, -1))} aria-label={t('Предыдущий месяц')}><Icon n="left" s={18} w={2.5} /></button>
            <span aria-live="polite">{monthLabel(m)}</span>
            <button className="ico" disabled={cur} onClick={() => setMonth(addMonths(m, 1))} aria-label={t('Следующий месяц')}><Icon n="right" s={18} w={2.5} /></button>
          </div>
          <button className="pill" aria-pressed={profile.hideSums} onClick={() => setProfile({ hideSums: !profile.hideSums })}><Icon n="eye" s={16} />{profile.hideSums ? t('Показать') : t('Скрыть')}</button>
        </div>
        <div><small>{t('Потрачено')}</small><strong>{money(d.cur)}</strong><p>{versus(d)}</p></div>
        <div>
          <div className="split" aria-hidden="true">{card > 0 && <i style={{ flexGrow: card }} />}{src.cash > 0 && <i className="y" style={{ flexGrow: src.cash }} />}</div>
          <dl><div><dt>Kaspi</dt><dd>{money(src.kaspi)}</dd></div><div><dt>Halyk</dt><dd>{money(src.halyk)}</dd></div><div className="y"><dt>{t('Наличные')}</dt><dd>{money(src.cash)}</dd></div></dl>
        </div>
        <a className="today" href="#limits">
          {!lim.total ? <><span className="grow"><small>{t('Лимит на месяц')}</small><b>{t('Задать лимит')}</b></span><Icon n="right" s={18} /></> : <>
            <span className="grow"><small>{cur ? (al!.today >= 0 ? t('Можно сегодня') : t('Сегодня перерасход')) : t('Итог месяца')}</small>
              <b className={cur ? (al!.today >= 0 ? 'ok' : 'warn') : pct <= 100 ? 'ok' : 'warn'}>{cur ? money(Math.abs(al!.today)) : pct <= 100 ? t('В лимите') : t('Лимит превышен')}</b></span>
            <span className={pct >= 80 ? 'meter warn' : 'meter ok'}><small>{t('Лимит')} {pct}%</small><span><i style={{ width: Math.min(100, pct) + '%' }} /></span></span></>}
        </a>
      </section>

      {list.length > 0 && <a className="way main" href={'#report-' + m}><span className="round"><Icon n="chart" s={22} /></span><span className="grow"><b>{t('Полный разбор месяца')}</b><small>{t('На что именно ушли деньги: категории, места, люди, дни')}</small></span><Icon n="right" s={18} /></a>}
      {check > 0 && <a className="alert" href="#review"><Coin size={36}>{check > 99 ? '99' : check}</Coin><span className="grow"><b>{t('Уточните категории')}</b><small>{t('Эти места Tiyn не узнал. Ответ запомнится.')}</small></span><Icon n="right" s={18} /></a>}
      {over.length > 0 && <a className="alert" href="#limits"><Coin size={36}>!</Coin><span className="grow"><b>{t('Лимит превышен: {0}', over.map(x => t(cat(x.c).name).toLowerCase()).join(', '))}</b><small>{t('Посмотреть лимиты по категориям')}</small></span><Icon n="right" s={18} /></a>}

      <div className="tools"><a href="#upload">{t('Выписки')}</a><a href="#plans">{t('Регулярные платежи')}</a><a href="#toi">{t('Той и қарыз')}</a><a href="#people">{t('Переводы людям')}</a></div>

      <div className="two">
        <div className="card tile"><small>{t('Доходы за месяц')}</small><b className="in">{money(income)}</b></div>
        <div className="card tile"><small>{income >= d.cur ? t('Осталось') : t('Потрачено сверх дохода')}</small><b>{money(Math.abs(income - d.cur))}</b></div>
      </div>

      <section className="card">
        <div className="row"><h2>{cur ? t('Последние операции') : t('Операции в конце месяца')}</h2><a className="link" href="#ops">{t('Все')}</a></div>
        {latest.map(o => <OpRow key={o.id} op={o} meta={dayShort(o.date, now)} />)}
        {!latest.length && <p className="muted">{t('В этом месяце операций ещё нет.')}</p>}
      </section>
    </div>
  );
}
