'use client';
import { useEffect, useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { go, Icon, Me, openOps, OpRow, Pace, Rank, Roll, Stars, useBadges, useMask, useMoney, Way } from '../ui';
import { addMonths, dayShort, monthLabel, monthName, monthOf } from '../../lib/dates';
import { allowance, byCat, bySource, counted, delta, inMonth, sum } from '../../lib/stats';
import { cat, SOURCES } from '../../lib/categories';
import { clarity } from '../../lib/review';
import { lastMonth, pace, unusual } from '../../lib/insights';
import { versus } from '../../lib/report';
import { plural } from '../../lib/format';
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

/** Число набегает от нуля один раз за запуск, дальше только при смене месяца */
let greeted = false;
export function Home() {
  const { now, setProfile } = useStore();
  const { profile, ops } = useData();
  const money = useMoney(), mask = useMask(), demo = useDemo(), { news, sort } = useBadges();
  const [month, setMonth] = useState<string | null>(null);
  const first = ops.reduce((a, o) => (o.date < a ? o.date : a), now).slice(0, 7);
  // Пока в новом месяце пусто, показываем последний месяц с данными
  const m = month ?? lastMonth(ops, now), cur = m === monthOf(now), lim = profile.limits;
  const clear = useMemo(() => clarity(ops, profile.rules, m), [ops, profile.rules, m]);
  const odd = useMemo(() => unusual(ops, m, now, profile.okay), [ops, m, now, profile.okay]);
  const line = useMemo(() => pace(ops, m, now), [ops, m, now]);

  const [from] = useState(greeted ? undefined : 0);
  useEffect(() => { if (ops.length) greeted = true; }, [ops.length]);

  const hello = (
    <div className="row">
      <span className="me"><small>Сәлем,</small><b>{profile.name}</b></span>
      <span className="row" style={{ gap: 8 }}>
        {ops.length > 0 && <button className="hbtn" aria-pressed={profile.hideSums} aria-label={profile.hideSums ? t('Показать суммы') : t('Скрыть суммы')} onClick={() => setProfile({ hideSums: !profile.hideSums })}><Icon n={profile.hideSums ? 'eyeOff' : 'eye'} s={22} /></button>}
        <a className="hbtn" href="#alerts" aria-label={t('Уведомления') + (news ? ': ' + news : '')}><Icon n="bell" s={22} />{news > 0 && <i>{news}</i>}</a><Me news={false} />
      </span>
    </div>
  );

  if (!ops.length) return (
    <div className="page">
      <section className="hero top vt-hero"><Stars />{hello}
        <div style={{ paddingTop: 24 }}><h1>{t('Узнайте, куда уходят деньги')}</h1><p className="hint" style={{ marginTop: 8 }}>{t('Загрузите выписку, и Tiyn разложит месяц по категориям, местам и людям.')}</p></div>
        <a className="btn mint" href="#upload"><Icon n="file" s={20} />{t('Загрузить выписки')}</a><i className="limb" aria-hidden="true" /></section>
      <div className="group">
        <Way to="receipt" icon="qr" title={t('Добавить чек')} hint={t('QR-код или фото, если платили наличными')} />
        <Way to="add" icon="cash" title={t('Записать наличные')} hint={t('Одной строкой: «такси 1500 и шаурма 1200»')} />
      </div>
      <button className="btn ghost" onClick={() => { demo(); window.scrollTo(0, 0); }}><Icon n="eye" s={20} />{t('Посмотреть на выдуманных данных')}</button>
      <p className="info"><Icon n="shield" s={20} /><span>{t('Tiyn не просит пароли от банков. Выписку вы скачиваете сами, она читается на этом устройстве.')}</span></p>
    </div>
  );

  const list = inMonth(counted(ops), m), d = delta(ops, m, now), src = bySource(list), income = sum(list, 'in'), al = allowance(ops, lim, now);
  const cats = byCat(list), top = cats.slice(0, 5);
  const pct = lim.total ? Math.round((d.cur / lim.total) * 100) : 0;
  const latest = inMonth(ops, m).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 5);
  const banks = (['kaspi', 'halyk', 'cash'] as const).filter(s => src[s] > 0);

  return (
    <div className="page wide">
      <section className="hero top vt-hero"><Stars />
        {hello}
        <div className="row">
          <div className="months" style={{ marginLeft: -12 }}>
            <button className="ico" disabled={m <= first} onClick={() => setMonth(addMonths(m, -1))} aria-label={t('Предыдущий месяц')}><Icon n="left" s={18} /></button>
            <span aria-live="polite">{monthLabel(m)}</span>
            <button className="ico" disabled={cur} onClick={() => setMonth(addMonths(m, 1))} aria-label={t('Следующий месяц')}><Icon n="right" s={18} /></button>
          </div>
        </div>
        <div><h1 className="sr">{t('Главная')}</h1><small>{t('Потрачено')}</small><strong><Roll to={d.cur} from={from} /></strong>
          <p className={'delta ' + (d.pct === null || !d.pct ? '' : d.pct > 0 ? 'bad' : 'good')}>{d.pct ? <Icon n={d.pct > 0 ? 'up' : 'downTrend'} s={18} /> : null}{versus(d)}</p></div>
        <div className="land">
          {d.cur <= 0 ? <i className="limb" aria-hidden="true" /> : <Pace key={m} quiet={from === undefined && !month} days={line.days} cur={line.cur} was={line.was} limit={cur ? lim.total : 0} curName={monthName(m)} prevName={monthName(line.prev)} label={t('Как копились траты: {0}', monthLabel(m)) + '. ' + versus(d)} />}
          {banks.length > 0 && <div className="purses">{banks.map(s => <button key={s} className={'purse ' + s} onClick={() => openOps({ src: s, month: m })}><span>{t(SOURCES[s])}</span><b>{money(src[s])}</b><small>{Math.max(1, Math.round((src[s] / d.cur) * 100))}%</small></button>)}</div>}
        </div>
      </section>

      <nav className="quick" aria-label={t('Быстрые действия')}>
        {([['upload', 'file', 'Выписка'], ['receipt', 'qr', 'Чек'], ['add', 'cash', 'Наличные'], ['limits', 'target', 'Лимиты']] as const).map(([to, icon, name]) => <a key={to} href={'#' + to}><span><Icon n={icon} s={26} /></span>{t(name)}</a>)}
      </nav>

      <div className="cols">
        <div className="aside">
          {list.length > 0 && <Way main to={'report-' + m} icon="bars" title={t('Полный разбор месяца')} hint={t('Главное, нетипичные траты и где сэкономить')} />}
          {sort > 0 && clear.dark > 0 && <a className="card clear" href="#review"><span className="row"><span><b>{t('Понятно, на что ушло')}</b></span><strong>{clear.pct}%</strong></span><span className="track"><i style={{ width: clear.pct + '%' }} /></span>
            <span className="row"><small>{t('Tiyn не узнал: {0}. Ответьте на несколько вопросов.', money(clear.dark))}</small><Icon n="right" s={16} /></span></a>}
          {odd.length > 0 && <a className="alert" href={'#report-' + m}><span className="round"><Icon n="warn" s={22} /></span><span className="grow"><b>{mask(odd[0].title)}</b><small>{odd.length > 1 ? t('И ещё нетипичных трат: {0}', odd.length - 1) : mask(odd[0].text)}</small></span><Icon n="right" s={16} /></a>}
          {!lim.total ? cur && <Way solo to="limits" icon="target" title={t('Задать лимит')} hint={t('Tiyn посчитает, сколько можно тратить в день')} />
            : <a className="card stack" style={{ gap: 8 }} href="#limits"><span className="row"><small>{cur ? (al!.today >= 0 ? t('Можно потратить сегодня') : t('Сегодня перерасход')) : t('Итог месяца')}</small><small>{t('Лимит')} {pct}%</small></span>
              <b className={'big ' + ((cur ? al!.today >= 0 : pct <= 100) ? 'in' : 'err')}>{cur ? money(Math.abs(al!.today)) : pct <= 100 ? t('В лимите') : t('Лимит превышен')}</b>
              <span className={pct > 100 ? 'track over' : pct >= 80 ? 'track gold' : 'track'}><i style={{ width: Math.min(100, pct) + '%' }} /></span></a>}
          <div className="two">
            <div className="card tile"><small>{t('Доходы')}</small><b className="in">{money(income)}</b></div>
            <div className="card tile"><small>{income >= d.cur ? t('Осталось') : t('Больше дохода на')}</small><b>{money(Math.abs(income - d.cur))}</b></div>
          </div>
        </div>
        <div>
          {top.length > 0 && <section className="card">
            <div className="row"><h2>{t('На что ушли деньги')}</h2><button className="link" onClick={() => go('stats')}>{t('Все')}</button></div>
            {top.map(([c, v]) => <Rank key={c} id={c} title={t(cat(c).name)} sum={money(v)} part={v / top[0][1]} hint={`${Math.max(1, Math.round((v / d.cur) * 100))}%`} onClick={() => openOps({ cat: c, month: m })} />)}
            {cats.length > 5 && <small style={{ paddingTop: 6 }}>{t('И ещё {0} {1} на {2}', cats.length - 5, plural(cats.length - 5, 'категория', 'категории', 'категорий'), money(cats.slice(5).reduce((s, x) => s + x[1], 0)))}</small>}
          </section>}
          <section className="card">
            <div className="row"><h2>{cur ? t('Последние операции') : t('Операции в конце месяца')}</h2><a className="link" href="#ops">{t('Все')}</a></div>
            {latest.map(o => <OpRow key={o.id} op={o} meta={dayShort(o.date, now)} />)}
            {!latest.length && <p className="muted">{t('В этом месяце операций ещё нет.')}</p>}
          </section>
        </div>
      </div>
    </div>
  );
}
