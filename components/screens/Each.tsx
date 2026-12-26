'use client';
import { useData, useStore } from '../store';
import { Sheet, useMoney } from '../ui';
import { cat, catsFor, personOf } from '../../lib/categories';
import { dayMonth } from '../../lib/dates';
import { t } from '../../lib/i18n';
import type { Op } from '../../lib/types';

/** Одному человеку платят за разное, поэтому категорию можно выбрать для каждого перевода. Запоминать здесь нечего: правило не появляется */
export function Each({ title, onClose }: { title: string | null; onClose: () => void }) {
  const { putOps, say } = useStore(), { ops } = useData(), money = useMoney();
  const list = title ? ops.filter(o => o.kind === 'out' && o.title === title && !o.own && !o.excluded).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt) : [];
  const set = (o: Op, c: string) => { putOps([{ ...o, cat: c, soft: undefined }]); say(`${dayMonth(o.date)}, ${money(o.amount)}: ${t(cat(c).name).toLowerCase()}`, () => putOps([o])); };
  return (
    <Sheet open={!!title} onClose={onClose} title={title ? personOf({ title }) : ''}>
      <p className="muted">{t('Выберите категорию для каждого перевода. На остальные переводы этому человеку она не повлияет.')}</p>
      <div>{list.map(o => (
        <div className="place each" key={o.id}><span className="grow"><b>{money(o.amount)}</b><small>{dayMonth(o.date)}</small></span>
          <select id={'each-' + o.id} className="field pick" aria-label={t('Категория') + ': ' + dayMonth(o.date) + ', ' + money(o.amount)} value={cat(o.cat).id} onChange={e => set(o, e.target.value)}>{catsFor('out').filter(c => c.id !== 'withdraw' && c.id !== 'fee').map(c => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</select></div>
      ))}</div>
      <button className="btn" onClick={onClose}>{t('Готово')}</button>
    </Sheet>
  );
}
