'use client';
import { useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Blank, CatGrid, CatIcon, go, Head, Icon, Sheet, useMoney } from '../ui';
import { Each } from './Each';
import { approx, clarity, nearby, pending, type Unknown } from '../../lib/review';
import { activity } from '../../lib/firms';
import { MANY } from '../../lib/oked';
import { LEGAL } from '../../lib/merchants';
import { catsFor, cat } from '../../lib/categories';
import { OWN_RULE } from '../../lib/import';
import { dayMonth } from '../../lib/dates';
import { plural } from '../../lib/format';
import { show } from '../../lib/report';
import { t } from '../../lib/i18n';
import type { Op } from '../../lib/types';

const FAST = { out: ['cafe', 'rest', 'food', 'transport', 'shop', 'home', 'health', 'work'], in: ['salary', 'side', 'stipend', 'people-in', 'gift-in', 'debt-in', 'refund'] };
/** За что платят переводом на карту: рынок, мастер, водитель, садака */
const PAID = ['transport', 'food', 'market', 'charity', 'cafe', 'shop', 'home', 'beauty'];
const DAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const PEOPLE = [['family', 'heart', 'Семья'], ['work', 'work', 'Работа'], ['debt', 'hand', 'Қарыз'], ['gift', 'gift', 'Подарок'], ['transfer', 'swap', 'Просто перевод']] as const;
/** Только название, без «ТОО» и кавычек: так его ищут люди */
const plainName = (s: string) => s.replace(LEGAL, '').replace(/["«»“”]/g, '').trim();
/** По одной карточке: сначала самые крупные суммы, один ответ применяется ко всем таким операциям */
export function Review() {
  const { putOps, setProfile, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney();
  const [each, setEach] = useState<string | null>(null);
  const [later, setLater] = useState<string[]>([]);
  const [all, setAll] = useState(false), [fix, setFix] = useState<Unknown | null>(null);
  const list = useMemo(() => pending(ops, profile.rules), [ops, profile.rules]);
  const clear = useMemo(() => clarity(ops, profile.rules), [ops, profile.rules]);
  const queue = [...list.filter(u => !later.includes(u.key)), ...list.filter(u => later.includes(u.key))], u = queue[0] as Unknown | undefined;
  const soft = useMemo(() => approx(ops), [ops]), near = useMemo(() => (u ? nearby(ops, u) : []), [ops, u]);

  const set = (c: string, u: Unknown) => {
    const before = profile.rules, rules = { ...before, [u.key]: c }, mine = c === OWN_RULE;
    // Ответ про человека касается и денег, которые он прислал обратно
    const back = u.person && (mine || c === 'debt') ? ops.filter(o => o.kind === 'in' && !o.own && !o.excluded && o.title === u.ops[0].title) : [];
    if (back.length) rules['+' + u.key] = mine ? OWN_RULE : 'debt-in';
    const was: Op[] = [...u.ops, ...back];
    putOps(was.map(o => (mine ? { ...o, own: 'own' as const } : { ...o, cat: o.kind === 'in' && c === 'debt' ? 'debt-in' : c, soft: undefined })));
    setProfile({ rules });
    setAll(false); setFix(null);
    say(mine ? t('{0}: это вы, больше не считаем тратой', u.title) : `${show(u.title)}: ${t(cat(c).name).toLowerCase()}`, () => { putOps(was); setProfile({ rules: before }); });
  };
  const agree = () => {
    const before = profile.rules, was = soft.flatMap(x => x.ops);
    putOps(was.map(o => ({ ...o, soft: undefined })));
    setProfile({ rules: { ...before, ...Object.fromEntries(soft.map(x => [x.key, x.ops[0].cat])) } });
    say(t('Запомнили категории'), () => { putOps(was); setProfile({ rules: before }); });
  };
  const guessed = <>
    <Each title={each} onClose={() => setEach(null)} />
    {soft.length > 0 && <section className="card queue"><h2>{t('Определили примерно')}</h2><small>{t('По виду деятельности из открытого реестра компаний. Нажмите на место, если категория другая.')}</small>
      {soft.map(x => <button className="place" key={x.key} onClick={() => setFix(x)}><CatIcon id={x.ops[0].cat} s={38} /><span className="grow">{show(x.title)}<small>{t(cat(x.ops[0].cat).name)}{activity(x.ops[0]) && ': ' + t(activity(x.ops[0])!.label).toLowerCase()}</small></span><b>{money(x.total)}</b></button>)}
      <button className="btn ghost" onClick={agree}><Icon n="check" s={18} />{t('Всё верно')}</button></section>}
    <Sheet open={!!fix} onClose={() => setFix(null)} title={fix ? show(fix.title) : ''}>{fix && <CatGrid label={t('Категория')} value={fix.ops[0].cat} ids={catsFor('out').map(c => c.id).filter(c => c !== 'withdraw' && c !== 'fee')} onPick={c => set(c, fix)} />}</Sheet>
  </>;
  const right = list.length ? <span className="badge">{list.length > 99 ? '99+' : list.length}</span> : undefined;
  if (!u) return (
    <div className="page"><Head title={t('Разобрать траты')} to="home" />
      <Blank icon="check" title={t('Всё разобрано')} text={t('Tiyn знает, на что ушли деньги из выписок. Поменять категорию можно, открыв операцию.')}><button className="btn" onClick={() => go('home')}>{t('На главную')}</button></Blank>{guessed}</div>
  );
  const last = u.ops.reduce((a, o) => (o.date > a ? o.date : a), ''), ids = FAST[u.kind], known = activity(u.ops[0]), name = plainName(u.raw ?? u.title);
  return (
    <div className="page">
      <Head title={t('Разобрать траты')} to="home" right={right} />
      <div className="clear"><div className="row"><small>{t('Понятно, на что ушло')}</small><strong>{clear.pct}%</strong></div><div className="track"><i style={{ width: clear.pct + '%' }} /></div>{clear.soft > 0 && <small>{t('Из них примерно, по реестру компаний: {0}%', clear.soft)}</small>}</div>
      <section className="sortcard" key={u.key} aria-live="polite">
        <div className="who2"><small>{u.person ? t('За что вы перевели?') : u.kind === 'in' ? t('Что это за поступление?') : t('Что это за место?')}</small><h2>{show(u.title)}</h2>
          <b className="huge">{u.kind === 'in' ? '+' : ''}{money(u.total)}</b><small>{u.ops.length > 1 ? t('{0} {1}, последняя {2}', u.ops.length, plural(u.ops.length, 'операция', 'операции', 'операций'), dayMonth(last)) : dayMonth(last)}</small>
          {u.raw && u.raw !== u.title && !u.person && <small>{t('В выписке')}: {u.raw}</small>}</div>
        {(known || u.ops[0].firm === MANY) && <p className="hint"><Icon n="shop" s={20} /><span>{known ? t('По реестру компаний: {0}', t(known.label).toLowerCase()) : t('В реестре несколько компаний с таким названием, и занимаются они разным.')}</span></p>}
        {u.person && <div className="two odd">{PEOPLE.map(([id, icon, name]) => <button key={id} className="btn plain" onClick={() => set(id, u)}><Icon n={icon} s={20} />{t(name)}</button>)}</div>}
        {u.person && <small style={{ textAlign: 'center' }}>{t('Или это была покупка:')}</small>}
        <CatGrid label={t('Категория')} ids={u.person ? PAID : ids} onPick={c => set(c, u)} more={() => setAll(true)} />
        {u.person && u.ops.length > 1 && <button className="textbtn" onClick={() => setEach(u.ops[0].title)}><Icon n="split" s={18} />{t('Выбрать для каждого перевода')}</button>}
        {u.kind === 'out' && <details className="recall"><summary><Icon n="bulb" s={20} /><b className="grow">{t('Не помните?')}</b><Icon n="down" s={16} /></summary>
          {near.map(({ op, same }) => <div className="place" key={op.id}><span className="grow">{dayMonth(op.date)}, {t(DAYS[new Date(op.date + 'T12:00').getDay()])}<small>{same.length ? t('В тот же день: {0}', same.map(show).join(', ')) : t('Других трат в тот день нет')}</small></span><b>{money(op.amount)}</b></div>)}
          {!u.person && <><small>{t('Найти это место в интернете. Поиск откроется в новой вкладке и получит только название.')}</small><div className="two"><a className="btn plain" target="_blank" rel="noreferrer" href={'https://2gis.kz/search/' + encodeURIComponent(name)}><Icon n="pin" s={20} />2GIS</a><a className="btn plain" target="_blank" rel="noreferrer" href={'https://www.google.com/search?q=' + encodeURIComponent(name + ' Казахстан')}><Icon n="search" s={20} />Google</a></div></>}</details>}
        <div className="row"><button className="textbtn" onClick={() => setLater([...later.filter(k => k !== u.key), u.key])}><Icon n="skip" s={18} />{t('Пропустить')}</button>
          {u.person ? <button className="textbtn" onClick={() => set(OWN_RULE, u)}>{t('Это мой счёт')}</button> : <button className="textbtn" onClick={() => set(u.kind === 'in' ? 'other-in' : 'other', u)}>{t('Оставить «Другое»')}</button>}</div>
      </section>
      {queue.length > 1 && <section className="card queue"><h2>{t('Дальше')}</h2>{queue.slice(1, 5).map(x => <div className="place" key={x.key}><span className="grow">{show(x.title)}<small>{x.ops.length} {plural(x.ops.length, 'операция', 'операции', 'операций')}</small></span><b>{x.kind === 'in' ? '+' : ''}{money(x.total)}</b></div>)}</section>}
      {guessed}
      <p className="info"><Icon n="info" s={20} /><span>{t('Ответ запомнится и применится ко всем таким операциям, в том числе в следующих выписках.')}</span></p>
      <Sheet open={all} onClose={() => setAll(false)} title={show(u.title)}><CatGrid label={t('Категория')} ids={catsFor(u.kind).map(c => c.id).filter(c => c !== 'withdraw' && c !== 'fee')} onPick={c => set(c, u)} /></Sheet>
    </div>
  );
}
