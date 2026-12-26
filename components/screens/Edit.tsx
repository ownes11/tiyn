'use client';
import { useRef, useState } from 'react';
import { Split } from './Split';
import { newId, useData, useDraft, useStore } from '../store';
import { back, Blank, CatGrid, CatIcon, Chips, go, Head, Icon, Seg, Sheet, Switch, useMoney } from '../ui';
import { calc, press } from '../../lib/quick';
import { cat as catOf, catsFor, guess, ruleFor, ruleKey, SOURCES } from '../../lib/categories';
import { num, plural, tenge } from '../../lib/format';
import { show } from '../../lib/report';
import { priceChange } from '../../lib/receipt';
import { follow, partsOf, unsplit } from '../../lib/split';
import { cashLeft } from '../../lib/stats';
import { activity } from '../../lib/firms';
import { t } from '../../lib/i18n';
import type { Kind, Op, Own, Source } from '../../lib/types';

const KEYS = ['7', '8', '9', '⌫', '4', '5', '6', '+', '1', '2', '3', '−', 'C', '0', '000', '='];
const NAMES: Record<string, string> = { '⌫': 'Стереть', '+': 'Плюс', '−': 'Минус', C: 'Очистить', '=': 'Посчитать' };
const CUR = [['KZT', '₸'], ['USD', '$'], ['EUR', '€'], ['RUB', '₽']] as const;
const OWN_HINT: Record<Own, string> = {
  own: 'Это перевод между своими счетами. Выключите, если это всё же трата или доход', loan: 'Это деньги банка, а не доход',
  cashin: 'Вы положили на карту свои же наличные', refund: 'Покупка и её возврат гасят друг друга',
};
interface F { expr: string; cur: string; rate: string; kind: Kind; cat: string; picked: boolean; title: string; source: Source; date: string; note: string; off: boolean }

/** Без id — новая операция, с id — правка существующей. После разделения форма открывается заново с новым остатком */
export function Edit({ id }: { id?: string }) {
  const { ops } = useData(), op = id ? ops.find(o => o.id === id) : undefined, key = useRef('');
  if (op) key.current = `${op.amount}:${op.full ?? ''}:${op.part ?? ''}`;
  return <Form key={key.current} id={id} />;
}
function Form({ id }: { id?: string }) {
  const { now, putOps, deleteOps, trash, setProfile, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney();
  const [old] = useState(() => ops.find(o => o.id === id));
  const [f, set, clear] = useDraft<F>(id ? 'edit-' + id : 'new', old
    ? { expr: String(Math.round(old.amount)), cur: 'KZT', rate: '', kind: old.kind, cat: old.cat, picked: true, title: old.title, source: old.source, date: old.date, note: old.note, off: old.excluded || !!old.own }
    : { expr: '0', cur: 'KZT', rate: '', kind: 'out', cat: 'other', picked: false, title: '', source: 'cash', date: '', note: '', off: false });
  const [always, setAlways] = useState(false);
  const [ask, setAsk] = useState(false), [cats, setCats] = useState(false);
  const up = (p: Partial<F>) => set({ ...f, ...p });

  if (id && !old) return <div className="page"><Head title={t('Операция')} to="ops" /><Blank icon="search" title={t('Операция не найдена')} text={t('Возможно, её удалили.')}><button className="btn" onClick={() => go('ops')}>{t('Ко всем операциям')}</button></Blank></div>;

  const typed = calc(f.expr), hasOp = /[+−]/.test(f.expr), date = f.date || now;
  const rate = f.cur === 'KZT' ? 1 : Number((f.rate || String(profile.rates[f.cur] ?? '')).replace(',', '.')) || 0;
  // Копейки из выписки не теряем, если сумму не меняли
  const total = old && f.cur === 'KZT' && typed === Math.round(old.amount) ? old.amount : Math.round(typed * rate);
  const same = old ? ops.filter(o => o.id !== old.id && !o.part && o.kind === f.kind && ruleKey(o.title) === ruleKey(f.title)) : [];
  const parts = old ? partsOf(ops, old.id) : [], parent = old?.part ? ops.find(o => o.id === old.part) : undefined;
  // Часть не может стать больше всей операции
  const over = !!parent && total >= parent.amount + old!.amount;
  const changedCat = !!old && !old.part && f.cat !== old.cat && !!f.title.trim();
  const wallet = old && cashLeft(ops).get(old.id);
  const setTitle = (title: string) => {
    if (f.picked) return up({ title });
    const g = guess(title, profile.rules);
    up({ title, cat: g.kind === f.kind ? g.cat : f.kind === 'in' ? 'other-in' : 'other' });
  };
  const setKind = (kind: Kind) => {
    const g = guess(f.title, profile.rules);
    up({ kind, picked: false, cat: g.kind === kind ? g.cat : kind === 'in' ? (f.title ? 'other-in' : 'salary') : 'other' });
  };
  const leave = () => { clear(); if (old) back('ops'); else go('home'); };
  const save = () => {
    if (!total || over || date > now) return;
    const op: Op = {
      ...old, id: old?.id ?? newId(), createdAt: old?.createdAt ?? Date.now(), kind: f.kind, cat: f.cat, source: f.source, date, amount: total,
      title: f.title.trim() || t(catsFor(f.kind).find(c => c.id === f.cat)!.name), note: f.note.trim(), excluded: f.off && !old?.own, own: f.off ? old?.own : undefined,
      orig: f.cur !== 'KZT' ? `${typed} ${f.cur}` : old?.orig, soft: old?.soft && f.cat === old.cat ? true : undefined,
    };
    const batch = [op, ...(old ? follow(ops, old, op).filter(x => !parent || total !== old.amount) : [])];
    if (parts.length) op.full = Math.round((total + parts.reduce((s, x) => s + x.amount, 0)) * 100) / 100;
    if (always && changedCat) {
      batch.push(...same.map(o => ({ ...o, cat: f.cat, soft: undefined })));
      setProfile({ rules: { ...profile.rules, [ruleFor(op)]: f.cat } });
    }
    if (f.cur !== 'KZT') setProfile({ rates: { ...profile.rates, [f.cur]: rate } });
    putOps(batch);
    say(!old ? t('Записали') : always && changedCat && batch.length > 1 ? t('Обновили {0} {1}', batch.length, plural(batch.length, 'операцию', 'операции', 'операций')) : t('Сохранили'));
    leave();
  };
  const remove = () => {
    const undo = trash([old!, ...parts]);
    say(t('Операция удалена'), () => { undo(); say(t('Вернули операцию')); });
    leave();
  };
  const giveBack = () => { const o = unsplit(ops, old!); if (!o) return; deleteOps([old!.id]); putOps([o]); say(t('Вернули в операцию')); clear(); go('edit-' + o.id); };
  const plan = () => {
    try { sessionStorage.setItem('tiyn:draft:plan', JSON.stringify({ open: true, title: show(old!.title), amount: Math.round(old!.amount), day: Number(old!.date.slice(8)), cat: old!.cat })); } catch { /* откроется пустая форма */ }
    go('plans');
  };

  return (
    <>
      <div className="page">
        <Head title={old ? t('Операция') : t('Новая операция')} to={old ? 'ops' : 'add'} />
        {old?.stmt || old?.items || old?.url || old?.orig || wallet ? <section className="card facts">
          {old.stmt && <div><small>{t('Источник')}</small><span>{t('Выписка {0}', SOURCES[old.source])}</span></div>}
          {old.raw && <div><small>{t('В выписке')}</small><span className="raw">{old.raw}</span></div>}
          {old.orig && <div><small>{t('В валюте')}</small><span>{old.orig}</span></div>}
          {wallet && <div><small>{t('Наличные')}</small><a className="link2" href={'#cash-' + old.id}>{wallet.left < 1 ? t('разобрано') : t('Разобрать {0}', money(wallet.left))}</a></div>}
          {old.url && <div><small>{t('Чек')}</small><a className="link2" href={old.url} target="_blank" rel="noreferrer noopener">{t('Открыть на сайте ОФД')}</a></div>}
          {old.items && <details open><summary className="row"><span><small>{t('Товары в чеке')}</small> {old.items.length}</span><Icon n="down" s={16} /></summary>{old.items.map((x, i) => { const p = priceChange(ops, x, old.date, old.id); return <div className="place" key={i}><span className="grow">{x.name}{p && <small className={p.pct > 0 ? 'err' : 'in'}>{p.pct > 0 ? '+' : '−'}{Math.abs(p.pct)}%</small>}</span><b>{money(x.sum)}</b></div>; })}</details>}
        </section> : null}
        {parent && <section className="card facts"><div><small>{t('Часть операции')}</small><a className="link2" href={'#edit-' + parent.id}>{show(parent.title)}, {money(parent.full ?? parent.amount)}</a></div></section>}
        {!parent && !parts.length && <Seg label={t('Вид операции')} value={f.kind} onPick={setKind} items={[['out', t('Расход')], ['in', t('Доход')]]} />}
        <section className="card stack">
          <div className="amount" aria-live="polite"><small>{hasOp ? f.expr.replace(/\d+/g, x => num(Number(x))).replace(/([+−])/g, ' $1 ') + ' =' : f.cur !== 'KZT' && rate ? '= ' + tenge(typed * rate) : t('Сумма')}</small><strong>{num(typed)} <span>{CUR.find(c => c[0] === f.cur)![1]}</span></strong></div>
          {!old && <div className="four" role="group" aria-label={t('Валюта')}>{CUR.map(([c, s]) => <button key={c} aria-pressed={f.cur === c} onClick={() => up({ cur: c, rate: '' })}>{s} {c === 'KZT' ? '' : c}</button>)}</div>}
          {f.cur !== 'KZT' && <div className="limrow"><label htmlFor="rate">{t('Курс: 1 {0} =', f.cur)}</label><input id="rate" className="field" inputMode="decimal" placeholder="₸" value={f.rate || (profile.rates[f.cur] ?? '')} onChange={e => up({ rate: e.target.value.replace(/[^\d.,]/g, '') })} /></div>}
          <div className="keys">{KEYS.map(k => <button key={k} className={k === '=' ? 'eq' : /[⌫+−C]/.test(k) ? 'fn' : ''} aria-label={NAMES[k] && t(NAMES[k])} onClick={() => up({ expr: press(f.expr, k) })}>{k === '⌫' ? <Icon n="back" s={24} /> : k}</button>)}</div>
        </section>
        <section className="card stack">
          <label htmlFor="title">{f.kind === 'in' ? t('От кого или за что') : t('На что')}</label>
          <input id="title" className="field" maxLength={60} placeholder={f.kind === 'in' ? t('Зарплата') : t('Например, Magnum')} value={f.title} onChange={e => setTitle(e.target.value)} />
          <span className="lab">{t('Категория')}</span>
          <button className="found wide" onClick={() => setCats(true)}><CatIcon id={f.cat} /><b className="grow">{t(catOf(f.cat).name)}</b><Icon n="down" s={16} /></button>
          {old?.firm && activity(old) && f.cat === old.cat && <small>{old.soft ? t('Категория примерная. Вид деятельности по реестру компаний: {0}.', t(activity(old)!.label).toLowerCase()) : t('Вид деятельности по реестру компаний: {0}.', t(activity(old)!.label).toLowerCase())}</small>}
          {changedCat && <Switch on={always} onChange={setAlways} title={t('Всегда так для «{0}»', show(f.title.trim()))} hint={same.length ? t('Изменить ещё {0} {1} и запомнить на будущее', same.length, plural(same.length, 'такую операцию', 'такие операции', 'таких операций')) : t('Запомнить категорию на будущее')} />}
          {!parent && <><span className="lab">{f.kind === 'in' ? t('Куда пришли деньги') : t('Чем платили')}</span>
          <Chips wrap label={t('Источник')} value={f.source} onPick={source => up({ source })} items={(Object.keys(SOURCES) as Source[]).map(s => [s, t(SOURCES[s])] as [Source, string])} />
          <label htmlFor="date">{t('Дата')}</label>
          <input id="date" className="field" type="date" max={now} value={date} onChange={e => e.target.value && up({ date: e.target.value })} />
          {date > now && <small className="err">{t('Дата ещё не наступила')}</small>}</>}
          <label htmlFor="note">{t('Комментарий')}</label>
          <input id="note" className="field" maxLength={120} placeholder={t('Необязательно')} value={f.note} onChange={e => up({ note: e.target.value })} />
          <Switch on={f.off} onChange={off => up({ off })} title={t('Не учитывать в аналитике')} hint={old?.own ? t(OWN_HINT[old.own]) : t('Например, купили другу, и он вернул деньги')} />
        </section>
        {old && f.kind === 'out' && <Split op={old} onChange={left => up({ expr: String(Math.round(left)) })} />}
        {old && f.kind === 'out' && !old.own && !parent && <button className="textbtn" onClick={plan}><Icon n="repeat" s={20} />{t('Сделать регулярным платежом')}</button>}
        {parent ? <button className="textbtn" onClick={giveBack}><Icon n="undo" s={18} />{t('Вернуть в операцию')}</button> : old && (ask
          ? <div className="card stack"><b>{t('Удалить эту операцию?')}</b><div className="two"><button className="btn plain" onClick={() => setAsk(false)}>{t('Отмена')}</button><button className="btn red" onClick={remove}>{t('Удалить')}</button></div></div>
          : <button className="textbtn red" onClick={() => setAsk(true)}><Icon n="trash" s={20} />{t('Удалить операцию')}</button>)}
      </div>
      <div className="bar"><button className="btn" disabled={!total || over || date > now} onClick={save}>{!typed ? t('Введите сумму') : over ? t('Должно быть меньше, чем {0}', money(parent!.amount + old!.amount)) : !rate ? t('Впишите курс') : old ? t('Сохранить') : f.kind === 'in' ? t('Записать доход') : t('Записать трату')}</button></div>
      <Sheet open={cats} onClose={() => setCats(false)} title={t('Категория')}><CatGrid label={t('Категория')} ids={catsFor(f.kind).map(c => c.id)} value={f.cat} onPick={c => { up({ cat: c, picked: true }); setCats(false); }} /></Sheet>
    </>
  );
}
