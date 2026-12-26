'use client';
import { useState } from 'react';
import { newId, useData, useStore } from '../store';
import { CatGrid, CatIcon, go, Icon, Sheet, useMoney } from '../ui';
import { cat, catsFor } from '../../lib/categories';
import { canSplit, fullOf, partsOf, split, unsplit } from '../../lib/split';
import { show } from '../../lib/report';
import { t } from '../../lib/i18n';
import type { Op } from '../../lib/types';

const FAST = ['food', 'cafe', 'transport', 'shop', 'health', 'home', 'charity'];

/** Одна оплата за разное: часть суммы уходит в другую категорию. onChange получает новый остаток */
export function Split({ op, onChange }: { op: Op; onChange: (left: number) => void }) {
  const { putOps, deleteOps, say } = useStore(), { ops } = useData(), money = useMoney();
  const [open, setOpen] = useState(false), [all, setAll] = useState(false), [v, setV] = useState(''), [c, setC] = useState(''), [title, setTitle] = useState('');
  const parts = partsOf(ops, op.id), amount = Number(v.replace(',', '.')) || 0, left = op.amount - amount, over = amount > 0 && left <= 0;
  const done = () => { setOpen(false); setAll(false); setV(''); setC(''); setTitle(''); };
  const save = () => {
    const r = split(op, { amount, cat: c, title }, newId());
    if (!r) return;
    onChange(r[0].amount); putOps(r); done();
    say(t('Разделили: {0} ушло в «{1}»', money(amount), t(cat(c).name)), () => { onChange(op.amount); deleteOps([r[1].id]); putOps([op]); });
  };
  const undo = (p: Op) => { const o = unsplit(ops, p); if (!o) return; onChange(o.amount); deleteOps([p.id]); putOps([o]); say(t('Вернули в операцию')); };
  const ids = FAST.filter(x => x !== op.cat);
  return (
    <>
      {parts.length > 0 && <section className="card"><div className="row"><h2>{t('Разделено на части')}</h2><b>{money(fullOf(op))}</b></div>
        <div className="place"><CatIcon id={op.cat} s={38} /><span className="grow">{t(cat(op.cat).name)}<small>{t('Остаток')}</small></span><b>{money(op.amount)}</b></div>
        {parts.map(p => <div className="place" key={p.id}><CatIcon id={p.cat} s={38} /><button className="plainbtn grow" onClick={() => go('edit-' + p.id)}>{show(p.title)}{show(p.title) !== t(cat(p.cat).name) && <small>{t(cat(p.cat).name)}</small>}</button><b>{money(p.amount)}</b><button className="ico" aria-label={t('Вернуть в операцию: {0}', show(p.title))} onClick={() => undo(p)}><Icon n="x" s={16} /></button></div>)}</section>}
      {canSplit(op) && <button className="btn ghost" onClick={() => setOpen(true)}><Icon n="split" s={20} />{parts.length ? t('Отделить ещё часть') : t('Разделить на части')}</button>}
      <Sheet open={open} onClose={done} title={t('Разделить на части')}>
        <p className="muted">{t('Например, на заправке вы взяли ещё и сок. Впишите, сколько стоила вторая покупка, и выберите её категорию.')}</p>
        <div className="stack"><label htmlFor="part-sum">{t('Сколько отделить, ₸')}</label><input id="part-sum" className="field" inputMode="decimal" autoComplete="off" placeholder="800" value={v} onChange={e => setV(e.target.value.replace(/[^\d.,]/g, '').slice(0, 12))} />
          {over && <small className="err" role="alert">{t('Должно быть меньше, чем {0}', money(op.amount))}</small>}</div>
        <div className="stack"><span className="lab">{t('Категория')}</span><CatGrid label={t('Категория')} value={c} ids={all ? catsFor('out').map(x => x.id).filter(x => x !== 'withdraw' && x !== 'fee' && x !== op.cat) : c && !ids.includes(c) ? [c, ...ids] : ids} onPick={setC} more={all ? undefined : () => setAll(true)} /></div>
        <div className="stack"><label htmlFor="part-name">{t('Что это было')}</label><input id="part-name" className="field" maxLength={60} placeholder={t('Необязательно')} value={title} onChange={e => setTitle(e.target.value)} /></div>
        {amount > 0 && !over && c && <p className="info"><Icon n="info" s={20} /><span aria-live="polite">{t('{0}: {1}. В «{2}» останется {3}.', t(cat(c).name), money(amount), t(cat(op.cat).name), money(left))}</span></p>}
        <button className="btn" disabled={!amount || over || !c} onClick={save}>{!amount ? t('Введите сумму') : !c ? t('Выберите категорию') : t('Разделить')}</button>
      </Sheet>
    </>
  );
}
