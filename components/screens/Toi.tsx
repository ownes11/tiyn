'use client';
import { useMemo, useState } from 'react';
import { newId, useData, useDraft, useStore } from '../store';
import { go, Head, OpRow, Seg, useMoney } from '../ui';
import { balances, type Balance } from '../../lib/debts';
import { counted, sum } from '../../lib/stats';
import { dayMonth, dayShort, daysBetween } from '../../lib/dates';
import { num, plural, tenge } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { Op } from '../../lib/types';

interface F { form: '' | 'gift' | 'party' | 'debt'; who: string; amount: number; date: string; dir: 'out' | 'in' }
const EMPTY: F = { form: '', who: '', amount: 0, date: '', dir: 'out' };

export function Toi({ tab }: { tab: 'toi' | 'debt' }) {
  const { now, putOps, deleteOps, setProfile, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney();
  const [f, set, clear] = useDraft<F>('toi-' + tab, EMPTY);
  const [open, setOpen] = useState<string | null>(null);
  const year = now.slice(0, 4);
  const gifts = useMemo(() => counted(ops).filter(o => o.cat === 'gift' || o.cat === 'gift-in').sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt), [ops]);
  const debts = useMemo(() => balances(ops), [ops]);
  const live = debts.filter(b => Math.abs(b.sum) >= 1), done = debts.filter(b => Math.abs(b.sum) < 1);
  const ours = gifts.filter(o => o.date.startsWith(year)), given = ours.filter(o => o.cat === 'gift');
  const parties = profile.parties.filter(p => p.date >= now).sort((a, b) => a.date.localeCompare(b.date));
  const usual = given.length ? sum(given) / given.length : 0;

  const cash = (title: string, amount: number, kind: 'out' | 'in', cat: string, date: string): Op => ({ id: newId(), kind, title, amount, cat, source: 'cash', date, note: '', excluded: false, createdAt: Date.now() });
  const save = () => {
    const who = f.who.trim();
    if (f.form === 'party') { setProfile({ parties: [...profile.parties, { id: newId(), title: who, date: f.date || now, amount: f.amount }] }); say(t('Добавили событие')); clear(); return; }
    const op = f.form === 'gift' ? cash(who, f.amount, f.dir, f.dir === 'out' ? 'gift' : 'gift-in', f.date || now) : cash(who, f.amount, f.dir, f.dir === 'out' ? 'debt' : 'debt-in', f.date || now);
    putOps([op]); clear();
    say(t('Записали'), () => deleteOps([op.id]), t('Отменить'));
  };
  const close = (b: Balance) => { const op = cash(b.name, Math.abs(b.sum), b.sum > 0 ? 'in' : 'out', b.sum > 0 ? 'debt-in' : 'debt', now); putOps([op]); setOpen(null); say(t('Долг закрыт'), () => deleteOps([op.id])); };
  const remind = async (b: Balance) => { try { await navigator.clipboard.writeText(t('Сәлем, {0}! Напоминаю про долг {1} от {2}.', b.name.replace(/ \p{Lu}\.$/u, ''), tenge(b.sum), dayMonth(b.since))); say(t('Текст скопирован, отправьте его в мессенджере')); } catch { say(t('Не получилось скопировать')); } };
  const ready = !!f.who.trim() && (f.amount > 0 || f.form === 'party') && (f.form === 'party' ? (f.date || now) >= now : (f.date || now) <= now);

  const form = f.form && (
    <section className="card stack">
      <h2>{f.form === 'party' ? t('Скоро той') : f.form === 'gift' ? t('Подарок наличными') : t('Долг наличными')}</h2>
      {f.form !== 'party' && <Seg label={t('Направление')} value={f.dir} onPick={dir => set({ ...f, dir })} items={f.form === 'gift' ? [['out', t('Я подарил(а)')], ['in', t('Мне подарили')]] : [['out', t('Дал(а) или вернул(а)')], ['in', t('Взял(а) или вернули')]]} />}
      <label htmlFor="t-who">{f.form === 'debt' ? t('Кто') : t('Событие или человек')}</label><input id="t-who" className="field" maxLength={50} placeholder={f.form === 'debt' ? t('Например, Ержан К.') : t('Например, свадьба Даны')} value={f.who} onChange={e => set({ ...f, who: e.target.value })} />
      <div className="two"><span><label htmlFor="t-sum">{t('Сумма')}, ₸</label><input id="t-sum" className="field" inputMode="numeric" value={f.amount ? num(f.amount) : ''} onChange={e => set({ ...f, amount: Number(e.target.value.replace(/\D/g, '').slice(0, 9)) })} /></span>
        <span><label htmlFor="t-date">{t('Дата')}</label><input id="t-date" className="field" type="date" min={f.form === 'party' ? now : undefined} max={f.form === 'party' ? undefined : now} value={f.date || now} onChange={e => e.target.value && set({ ...f, date: e.target.value })} /></span></div>
      {f.form === 'party' && usual > 0 && <small>{t('Обычно вы дарите около {0}', money(usual))}</small>}
      <div className="two"><button className="btn ghost" onClick={clear}>{t('Отмена')}</button><button className="btn" disabled={!ready} onClick={save}>{t('Записать')}</button></div>
    </section>
  );

  return (
    <div className="page">
      <Head title={t('Той и қарыз')} to="home" />
      <Seg label={t('Раздел')} value={tab} onPick={v => go(v === 'toi' ? 'toi' : 'toi-debt')} items={[['toi', t('Той и подарки')], ['debt', t('Қарыз')]]} />
      <a className="info aslink2" href="#people"><span>{t('Переводы попадают сюда сами, если отметить человека как «Подарок» или «Қарыз» в разделе «Переводы людям». Вручную нужны только наличные.')}</span></a>
      {tab === 'toi' ? <>
        <div className="two"><div className="card tile"><small>{t('Подарено в {0}', year)}</small><b>{money(sum(given))}</b><small>{given.length} {plural(given.length, 'подарок', 'подарка', 'подарков')}</small></div><div className="card tile"><small>{t('Получено в {0}', year)}</small><b className="in">{money(sum(ours, 'in'))}</b></div></div>
        {parties.map(p => { const d = daysBetween(now, p.date); return <section className="hero" key={p.id}><div><small>{d === 0 ? t('сегодня') : d === 1 ? t('завтра') : t('через {0} {1}', d, plural(d, 'день', 'дня', 'дней'))} · {dayMonth(p.date)}</small><b className="ptitle">{p.title}</b>{p.amount > 0 && <p>{t('Приготовить {0}', money(p.amount))}</p>}</div>
          <button className="pill" onClick={() => { const before = profile.parties; setProfile({ parties: before.filter(x => x.id !== p.id) }); say(t('Событие убрано'), () => setProfile({ parties: before })); }}>{t('Убрать')}</button></section>; })}
        {form || <div className="two"><button className="btn ghost" onClick={() => set({ ...EMPTY, form: 'party' })}>{t('Скоро той')}</button><button className="btn" onClick={() => set({ ...EMPTY, form: 'gift' })}>{t('Записать подарок')}</button></div>}
        {gifts.length > 0 ? <section className="card">{gifts.map(o => <OpRow key={o.id} op={o} meta={dayShort(o.date, now)} />)}</section> : <div className="card center"><b>{t('Подарков пока нет')}</b><p className="muted">{t('Здесь будет видно, кому и сколько вы дарили и что дарили вам.')}</p></div>}
      </> : <>
        <div className="two"><div className="card tile"><small>{t('Должны вам')}</small><b className="in">{money(live.reduce((s, b) => s + Math.max(0, b.sum), 0))}</b></div><div className="card tile"><small>{t('Должны вы')}</small><b>{money(live.reduce((s, b) => s + Math.max(0, -b.sum), 0))}</b></div></div>
        {form || <button className="btn" onClick={() => set({ ...EMPTY, form: 'debt' })}>{t('Записать долг')}</button>}
        {live.map(b => (
          <section className="card stack" key={b.key}>
            <button className="plainbtn row" onClick={() => setOpen(open === b.key ? null : b.key)} aria-expanded={open === b.key}><span className="grow"><b>{b.name}</b><small>{b.sum > 0 ? t('должен вам') : t('вы должны')} · {t('с {0}', dayMonth(b.since))}</small></span><b className={b.sum > 0 ? 'sum in' : 'sum'}>{money(Math.abs(b.sum))}</b></button>
            <div className="two">{b.sum > 0 && <button className="btn ghost" onClick={() => remind(b)}>{t('Напомнить')}</button>}<button className="btn ghost" onClick={() => close(b)}>{b.sum > 0 ? t('Вернули наличными') : t('Вернул(а) наличными')}</button></div>
            {open === b.key && <div>{[...b.ops].reverse().map(o => <OpRow key={o.id} op={o} meta={dayShort(o.date, now)} />)}</div>}
          </section>
        ))}
        {!live.length && <div className="card center"><b>{t('Никто никому не должен')}</b><p className="muted">{t('Долги не считаются тратами: деньги вернутся.')}</p></div>}
        {done.length > 0 && <details className="card fold"><summary><b>{t('Закрытые долги')}</b></summary>{done.map(b => <div className="place" key={b.key}><span className="grow">{b.name}<small>{b.ops.length} {plural(b.ops.length, 'операция', 'операции', 'операций')}</small></span><b>{money(b.ops.filter(o => o.kind === b.ops[0].kind).reduce((s, o) => s + o.amount, 0))}</b></div>)}</details>}
      </>}
    </div>
  );
}
