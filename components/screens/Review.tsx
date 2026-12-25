'use client';
import { useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Blank, CatGrid, go, Head, Icon, Sheet, useMoney } from '../ui';
import { clarity, pending, type Unknown } from '../../lib/review';
import { catsFor, cat } from '../../lib/categories';
import { OWN_RULE } from '../../lib/import';
import { dayMonth } from '../../lib/dates';
import { plural } from '../../lib/format';
import { show } from '../../lib/report';
import { t } from '../../lib/i18n';
import type { Op } from '../../lib/types';

const FAST = { out: ['cafe', 'food', 'transport', 'shop', 'home', 'health', 'beauty'], in: ['salary', 'side', 'stipend', 'people-in', 'gift-in', 'debt-in', 'refund'] };
const PEOPLE = [['family', 'heart', 'Семья'], ['debt', 'hand', 'Қарыз'], ['gift', 'gift', 'Подарок'], ['transfer', 'swap', 'Просто перевод']] as const;
/** По одной карточке: сначала самые крупные суммы, один ответ применяется ко всем таким операциям */
export function Review() {
  const { putOps, setProfile, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney();
  const [later, setLater] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const list = useMemo(() => pending(ops, profile.rules), [ops, profile.rules]);
  const clear = useMemo(() => clarity(ops, profile.rules), [ops, profile.rules]);
  const queue = [...list.filter(u => !later.includes(u.key)), ...list.filter(u => later.includes(u.key))], u = queue[0] as Unknown | undefined;

  const set = (c: string) => {
    if (!u) return;
    const before = profile.rules, rules = { ...before, [u.key]: c }, mine = c === OWN_RULE;
    // Ответ про человека касается и денег, которые он прислал обратно
    const back = u.person && (mine || c === 'debt') ? ops.filter(o => o.kind === 'in' && !o.own && !o.excluded && o.title === u.ops[0].title) : [];
    if (back.length) rules['+' + u.key] = mine ? OWN_RULE : 'debt-in';
    const was: Op[] = [...u.ops, ...back];
    putOps(was.map(o => (mine ? { ...o, own: 'own' as const } : { ...o, cat: o.kind === 'in' && c === 'debt' ? 'debt-in' : c })));
    setProfile({ rules });
    setAll(false);
    say(mine ? t('{0}: это вы, больше не считаем тратой', u.title) : `${show(u.title)}: ${t(cat(c).name).toLowerCase()}`, () => { putOps(was); setProfile({ rules: before }); });
  };
  const right = list.length ? <span className="badge">{list.length > 99 ? '99+' : list.length}</span> : undefined;
  if (!u) return (
    <div className="page"><Head title={t('Разобрать траты')} to="home" />
      <Blank icon="check" title={t('Всё разобрано')} text={t('Tiyn знает, на что ушли деньги из выписок. Поменять категорию можно, открыв операцию.')}><button className="btn" onClick={() => go('home')}>{t('На главную')}</button></Blank></div>
  );
  const last = u.ops.reduce((a, o) => (o.date > a ? o.date : a), ''), ids = FAST[u.kind];
  return (
    <div className="page">
      <Head title={t('Разобрать траты')} to="home" right={right} />
      <div className="clear"><div className="row"><small>{t('Понятно, на что ушло')}</small><strong>{clear.pct}%</strong></div><div className="track"><i style={{ width: clear.pct + '%' }} /></div></div>
      <section className="sortcard" key={u.key} aria-live="polite">
        <div className="who2"><small>{u.person ? t('За что вы перевели?') : u.kind === 'in' ? t('Что это за поступление?') : t('Что это за место?')}</small><h2>{show(u.title)}</h2>
          <b className="huge">{u.kind === 'in' ? '+' : ''}{money(u.total)}</b><small>{u.ops.length > 1 ? t('{0} {1}, последняя {2}', u.ops.length, plural(u.ops.length, 'операция', 'операции', 'операций'), dayMonth(last)) : dayMonth(last)}</small>
          {u.raw && u.raw !== u.title && !u.person && <small>{t('В выписке')}: {u.raw}</small>}</div>
        {u.person && <div className="two">{PEOPLE.map(([id, icon, name]) => <button key={id} className="btn plain" onClick={() => set(id)}><Icon n={icon === 'heart' ? 'users' : icon} s={20} />{t(name)}</button>)}</div>}
        {u.person && <small style={{ textAlign: 'center' }}>{t('Или это была покупка:')}</small>}
        <CatGrid label={t('Категория')} ids={ids} onPick={set} />
        <button className="btn ghost" onClick={() => setAll(true)}>{t('Другая категория')}</button>
        <div className="row"><button className="textbtn" onClick={() => setLater([...later.filter(k => k !== u.key), u.key])}><Icon n="skip" s={18} />{t('Пропустить')}</button>
          {u.person ? <button className="textbtn" onClick={() => set(OWN_RULE)}>{t('Это мой счёт')}</button> : <button className="textbtn" onClick={() => set(u.kind === 'in' ? 'other-in' : 'other')}>{t('Оставить «Другое»')}</button>}</div>
      </section>
      {queue.length > 1 && <section className="card queue"><h2>{t('Дальше')}</h2>{queue.slice(1, 5).map(x => <div className="place" key={x.key}><span className="grow">{show(x.title)}<small>{x.ops.length} {plural(x.ops.length, 'операция', 'операции', 'операций')}</small></span><b>{x.kind === 'in' ? '+' : ''}{money(x.total)}</b></div>)}</section>}
      <p className="info"><Icon n="info" s={20} /><span>{t('Ответ запомнится и применится ко всем таким операциям, в том числе в следующих выписках.')}</span></p>
      <Sheet open={all} onClose={() => setAll(false)} title={show(u.title)}><CatGrid label={t('Категория')} ids={catsFor(u.kind).map(c => c.id).filter(c => c !== 'withdraw' && c !== 'fee')} onPick={set} /></Sheet>
    </div>
  );
}
