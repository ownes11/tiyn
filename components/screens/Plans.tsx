'use client';
import { useMemo, useState } from 'react';
import { newId, useData, useDraft, useStore } from '../store';
import { Blank, Head, Icon, useMoney } from '../ui';
import { regular, usualIncome, type Regular } from '../../lib/plans';
import { addMonths, dayMonth, daysBetween, monthName, monthOf, monthShort } from '../../lib/dates';
import { guess, OUT, SOURCES } from '../../lib/categories';
import { num, plural } from '../../lib/format';
import { show } from '../../lib/report';
import { t } from '../../lib/i18n';
import type { Source } from '../../lib/types';

interface F { open: boolean; title: string; amount: number; day: number; cat: string; count: number; start: string }
const EMPTY: F = { open: false, title: '', amount: 0, day: 1, cat: '', count: 0, start: '' };
const digits = (s: string, n: number) => Number(s.replace(/\D/g, '').slice(0, n));

export function Plans() {
  const { now, setProfile, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney();
  const [f, set, clear] = useDraft<F>('plan', EMPTY);
  const [open, setOpen] = useState<string | null>(null);
  const list = useMemo(() => regular(ops, profile, now), [ops, profile, now]);
  const income = useMemo(() => usualIncome(ops, now), [ops, now]);
  const next = addMonths(monthOf(now), 1), sum = list.reduce((s, p) => s + p.amount, 0);
  const forget = list.filter(p => !p.manual && p.cat === 'subs' && p.months >= 3)[0];

  const add = () => {
    const c = f.cat || guess(f.title, profile.rules).cat;
    const plan = { id: newId(), title: f.title.trim(), amount: f.amount, day: Math.min(31, Math.max(1, f.day)), cat: OUT.some(x => x.id === c) ? c : 'other', ...(f.count > 1 ? { count: f.count, start: f.start || monthOf(now) } : {}) };
    setProfile({ plans: [...profile.plans, plan] });
    clear(); say(t('Добавили регулярный платёж'));
  };
  const hide = (p: Regular) => {
    const before = { plans: profile.plans, notPlans: profile.notPlans };
    setProfile(p.manual ? { plans: profile.plans.filter(x => x.id !== p.id) } : { notPlans: [...profile.notPlans, p.id] });
    say(p.manual ? t('Платёж удалён') : t('Больше не считаем его регулярным'), () => setProfile(before));
  };
  const soon = (p: Regular) => { const d = daysBetween(now, p.next); return d < 0 ? t('ожидался {0}', dayMonth(p.next)) : d === 0 ? t('сегодня') : d === 1 ? t('завтра') : t('через {0} {1}', d, plural(d, 'день', 'дня', 'дней')); };

  return (
    <div className="page">
      <Head title={t('Регулярные платежи')} to="more" />
      {list.length > 0 && <section className="hero vt-hero"><div><small>{t('Обязательные платежи в месяц')}</small><strong>{money(sum)}</strong></div>
        {income > 0 && <><dl><div><dt>{t('Обычный доход')}</dt><dd>{money(income)}</dd></div><div><dt>{t('Останется на жизнь')}</dt><dd>{money(income - sum)}</dd></div></dl>
          <div className={sum > income ? 'track red' : 'track'}><i style={{ width: Math.min(100, (sum / income) * 100) + '%' }} /></div><span className="hint">{t('Это {0}% дохода', Math.round((sum / income) * 100))}</span></>}</section>}
      {forget && <p className="verdict bad"><Icon n="repeat" s={20} /><span>{t('{0}: списывается уже {1} {2}, всего {3}. Подписка ещё нужна?', show(forget.title), forget.months, plural(forget.months, 'месяц', 'месяца', 'месяцев'), money(forget.total))}</span></p>}
      {list.length > 0 ? <section className="card">
        {list.map(p => (
          <div className="plan" key={p.id}>
            <button className="plainbtn row" onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id}>
              <span className="when"><b>{Number(p.next.slice(8))}</b><small>{monthShort(p.next).toLowerCase()}</small></span>
              <span className="grow"><b>{show(p.title)}</b><small>{soon(p)}{p.source ? ', ' + t(SOURCES[p.source as Source]) : ''}</small>
                {p.was && <small className={p.amount > p.was ? 'err' : 'in'}>{t('Было {0}, стало {1}', money(p.was), money(p.amount))}</small>}
                {p.count && <><small>{t('Оплачено {0} из {1}', p.paid!, p.count)}</small><span className="track"><i style={{ width: (p.paid! / p.count) * 100 + '%' }} /></span></>}</span>
              <b className="sum">−{money(p.amount)}</b></button>
            {open === p.id && <div className="stack inner">{!p.manual && <small>{t('Нашли в операциях: {0} {1}, всего {2}', p.months, plural(p.months, 'месяц', 'месяца', 'месяцев'), money(p.total))}</small>}<button className="btn ghost" onClick={() => hide(p)}>{p.manual ? t('Удалить платёж') : t('Это не регулярный платёж')}</button></div>}
          </div>
        ))}</section>
        : <Blank icon="repeat" title={t('Регулярных платежей пока нет')} text={t('Tiyn найдёт их сам, когда увидит одинаковые списания два-три месяца подряд. Аренду или рассрочку можно добавить вручную.')} />}
      {!f.open ? <button className="btn" onClick={() => set({ ...f, open: true })}><Icon n="plus" s={18} />{t('Добавить платёж')}</button> : <section className="card stack">
        <h2>{t('Новый платёж')}</h2>
        <label htmlFor="p-title">{t('За что')}</label><input id="p-title" className="field" maxLength={60} placeholder={t('Например, аренда квартиры')} value={f.title} onChange={e => set({ ...f, title: e.target.value })} />
        <div className="two"><span><label htmlFor="p-sum">{t('Сумма')}, ₸</label><input id="p-sum" className="field" inputMode="numeric" value={f.amount ? num(f.amount) : ''} onChange={e => set({ ...f, amount: digits(e.target.value, 9) })} /></span>
          <span><label htmlFor="p-day">{t('День месяца')}</label><input id="p-day" className="field" inputMode="numeric" value={f.day || ''} onChange={e => set({ ...f, day: Math.min(31, digits(e.target.value, 2)) })} /></span></div>
        <label htmlFor="p-cat">{t('Категория')}</label><select id="p-cat" className="field pick" value={f.cat || (guess(f.title, profile.rules).kind === 'out' ? guess(f.title, profile.rules).cat : 'other')} onChange={e => set({ ...f, cat: e.target.value })}>{OUT.map(c => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</select>
        <label htmlFor="p-count">{t('Сколько всего платежей, если это рассрочка')}</label><input id="p-count" className="field" inputMode="numeric" placeholder={t('Необязательно')} value={f.count || ''} onChange={e => set({ ...f, count: digits(e.target.value, 3) })} />
        {f.count > 1 && <><label htmlFor="p-start">{t('Месяц первого платежа')}</label><select id="p-start" className="field pick" value={f.start || monthOf(now)} onChange={e => set({ ...f, start: e.target.value })}>{Array.from({ length: 37 }, (_, i) => addMonths(next, -i)).map(m => <option key={m} value={m}>{monthName(m)} {m.slice(0, 4)}</option>)}</select></>}
        <div className="two"><button className="btn plain" onClick={clear}>{t('Отмена')}</button><button className="btn" disabled={!f.title.trim() || !f.amount || !f.day} onClick={add}>{t('Добавить')}</button></div></section>}
      {profile.notPlans.length > 0 && <button className="textbtn" onClick={() => setProfile({ notPlans: [] })}>{t('Вернуть скрытые: {0}', profile.notPlans.length)}</button>}
      <p className="info"><Icon n="bell" s={20} /><span>{t('За три дня до списания напоминание появится в уведомлениях внутри Tiyn. Сами платежи Tiyn не проводит.')}</span></p>
    </div>
  );
}
