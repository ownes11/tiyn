'use client';
import { useState } from 'react';
import { newId, useData, useDraft, useStore } from '../store';
import { back, Chips, go, Head, Seg, Switch } from '../ui';
import { calc, press } from '../../lib/quick';
import { catsFor, guess, ruleKey, SOURCES } from '../../lib/categories';
import { num, plural } from '../../lib/format';
import type { Kind, Op, Source } from '../../lib/types';

const KEYS = ['7', '8', '9', '⌫', '4', '5', '6', '+', '1', '2', '3', '−', 'C', '0', '000', '='];
const NAMES: Record<string, string> = { '⌫': 'Стереть', '+': 'Плюс', '−': 'Минус', C: 'Очистить', '=': 'Посчитать' };
interface F { expr: string; kind: Kind; cat: string; picked: boolean; title: string; source: Source; date: string; note: string; excluded: boolean }

/** Без id — новая операция, с id — правка существующей */
export function Edit({ id }: { id?: string }) {
  const { now, putOps, deleteOps, setProfile, say } = useStore();
  const { ops, profile } = useData();
  const [old] = useState(() => ops.find(o => o.id === id));
  const [f, set, clear] = useDraft<F>(id ? 'edit-' + id : 'new', old
    ? { expr: String(old.amount), kind: old.kind, cat: old.cat, picked: true, title: old.title, source: old.source, date: old.date, note: old.note, excluded: old.excluded }
    : { expr: '0', kind: 'out', cat: 'other', picked: false, title: '', source: 'cash', date: '', note: '', excluded: false });
  const [always, setAlways] = useState(false);
  const [ask, setAsk] = useState(false);
  const up = (p: Partial<F>) => set({ ...f, ...p });

  if (id && !old) return <div className="page"><Head title="Операция" to="ops" /><div className="card center"><b>Операция не найдена</b><p className="muted">Возможно, её удалили.</p><button className="btn" onClick={() => go('ops')}>Ко всем операциям</button></div></div>;

  const total = calc(f.expr), hasOp = /[+−]/.test(f.expr), date = f.date || now;
  const same = old ? ops.filter(o => o.id !== old.id && o.kind === f.kind && ruleKey(o.title) === ruleKey(f.title)) : [];
  const changedCat = !!old && f.cat !== old.cat && !!f.title.trim();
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
    if (!total || date > now) return;
    const op: Op = {
      id: old?.id ?? newId(), createdAt: old?.createdAt ?? Date.now(), kind: f.kind, cat: f.cat, source: f.source, date, amount: total,
      title: f.title.trim() || catsFor(f.kind).find(c => c.id === f.cat)!.name, note: f.note.trim(), excluded: f.excluded,
    };
    const batch = [op];
    if (always && changedCat) {
      batch.push(...same.map(o => ({ ...o, cat: f.cat })));
      setProfile({ rules: { ...profile.rules, [ruleKey(op.title)]: f.cat } });
    }
    putOps(batch);
    say(!old ? 'Записали' : batch.length > 1 ? `Обновили ${batch.length} ${plural(batch.length, 'операцию', 'операции', 'операций')}` : 'Сохранили');
    leave();
  };
  const remove = () => {
    deleteOps([old!.id]);
    say('Операция удалена', () => { putOps([old!]); say('Вернули операцию'); });
    leave();
  };

  return (
    <>
      <div className="page withbar">
        <Head title={old ? 'Операция' : 'Новая операция'} to={old ? 'ops' : 'add'} />
        <Seg label="Вид операции" value={f.kind} onPick={setKind} items={[['out', 'Расход'], ['in', 'Доход']]} />
        <section className="card stack">
          <div className="amount" aria-live="polite"><small>{hasOp ? f.expr.replace(/\d+/g, x => num(Number(x))).replace(/([+−])/g, ' $1 ') + ' =' : 'Сумма'}</small><strong>{num(total)} <span>₸</span></strong></div>
          <div className="keys">{KEYS.map(k => <button key={k} className={k === '=' ? 'eq' : /[⌫+−C]/.test(k) ? 'fn' : ''} aria-label={NAMES[k]} onClick={() => up({ expr: press(f.expr, k) })}>{k}</button>)}</div>
        </section>
        <section className="card stack">
          <label htmlFor="title">{f.kind === 'in' ? 'От кого или за что' : 'На что'}</label>
          <input id="title" className="field" maxLength={60} placeholder={f.kind === 'in' ? 'Зарплата' : 'Например, Magnum'} value={f.title} onChange={e => setTitle(e.target.value)} />
          <span className="lab">Категория</span>
          <Chips wrap label="Категория" value={f.cat} onPick={c => up({ cat: c, picked: true })} items={catsFor(f.kind).map(c => [c.id, c.name] as [string, string])} />
          {changedCat && <Switch on={always} onChange={setAlways} title={`Всегда так для «${f.title.trim()}»`} hint={same.length ? `Изменить ещё ${same.length} ${plural(same.length, 'такую операцию', 'такие операции', 'таких операций')} и запомнить на будущее` : 'Запомнить категорию на будущее'} />}
          <span className="lab">{f.kind === 'in' ? 'Куда пришли деньги' : 'Чем платили'}</span>
          <Chips wrap label="Источник" value={f.source} onPick={source => up({ source })} items={Object.entries(SOURCES) as [Source, string][]} />
          <label htmlFor="date">Дата</label>
          <input id="date" className="field" type="date" max={now} value={date} onChange={e => e.target.value && up({ date: e.target.value })} />
          {date > now && <small className="err">Дата ещё не наступила</small>}
          <label htmlFor="note">Комментарий</label>
          <input id="note" className="field" maxLength={120} placeholder="Необязательно" value={f.note} onChange={e => up({ note: e.target.value })} />
          <Switch on={f.excluded} onChange={excluded => up({ excluded })} title="Не учитывать в аналитике" hint="Например, купили другу, и он вернул деньги" />
        </section>
        {old && (ask
          ? <div className="card stack"><b>Удалить эту операцию?</b><div className="two"><button className="btn ghost" onClick={() => setAsk(false)}>Отмена</button><button className="btn red" onClick={remove}>Удалить</button></div></div>
          : <button className="textbtn red" onClick={() => setAsk(true)}>Удалить операцию</button>)}
      </div>
      <div className="bar"><button className="btn" disabled={!total || date > now} onClick={save}>{!total ? 'Введите сумму' : old ? 'Сохранить' : f.kind === 'in' ? 'Записать доход' : 'Записать трату'}</button></div>
    </>
  );
}
