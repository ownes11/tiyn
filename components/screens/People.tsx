'use client';
import { useMemo, useState } from 'react';
import { useData, useStore } from '../store';
import { Blank, CatGrid, CatIcon, go, Head, Icon, openOps, Sheet, useMoney } from '../ui';
import { cat, OUT, personOf, ruleFor } from '../../lib/categories';
import { OWN_RULE } from '../../lib/import';
import { mark } from '../../lib/section';
import { RelativePick } from './Section';
import { Each } from './Each';
import { addMonths, monthOf } from '../../lib/dates';
import { plural } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { Op } from '../../lib/types';

interface P { name: string; key: string; out: Op[]; in: Op[]; total: number }
/** За что чаще всего платят переводом. Остальные категории открываются кнопкой «Другая» */
const FAST = ['transport', 'food', 'market', 'charity', 'family', 'work', 'debt', 'gift'];
const HINT: Record<string, string> = { transfer: 'Пока считается как обычный перевод', work: 'Попадёт в раздел «Работа»', debt: 'Не трата. Кто кому должен, видно в разделе «Той и қарыз»', gift: 'Попадёт в подарки в разделе «Той и қарыз»' };

export function People() {
  const { now, putOps, setProfile, say } = useStore();
  const { ops, profile } = useData();
  const money = useMoney(), from = addMonths(monthOf(now), -2) + '-01';
  const list = useMemo(() => {
    const m = new Map<string, P>();
    for (const o of ops) {
      if (!/^Перевод: (?!карта )/.test(o.title) || o.own || o.excluded) continue;
      const key = ruleFor({ title: o.title, kind: 'out' }), p = m.get(key) ?? { name: personOf(o), key, out: [], in: [], total: 0 };
      p[o.kind].push(o);
      if (o.kind === 'out' && o.date >= from) p.total += o.amount;
      m.set(key, p);
    }
    return [...m.values()].filter(p => p.out.length).sort((a, b) => b.total - a.total || b.out.length - a.out.length);
  }, [ops, from]);

  /** Решение запоминаем и применяем ко всем переводам этого человека, прошлым и будущим */
  const set = (p: P, c: string) => {
    const before = profile.rules, r = mark(ops, before, p.key, c);
    putOps(r.ops); setProfile({ rules: r.rules });
    say(c === OWN_RULE ? t('{0}: это вы, больше не считаем тратой', p.name) : `${p.name}: ${t(cat(c).name).toLowerCase()}`, () => { putOps(r.was); setProfile({ rules: before }); });
  };
  const [more, setMore] = useState<P | null>(null), [each, setEach] = useState<string | null>(null);
  const recent = list.filter(p => p.total > 0);

  return (
    <div className="page">
      <Head title={t('Переводы людям')} to="more" />
      <p className="muted">{t('Многие платят за товары и услуги переводом на карту. Отметьте один раз, за что вы платите человеку, и Tiyn применит это ко всем переводам ему. Если платите за разное, выберите категорию для каждого перевода.')}</p>
      {!list.length ? <Blank icon="users" title={t('Переводов пока нет')} text={t('Они появятся после загрузки выписки.')}><button className="btn" onClick={() => go('upload')}>{t('Загрузить выписки')}</button></Blank>
        : <div className="card row"><span><small>{t('Переведено за 3 месяца')}</small><b className="big">{money(recent.reduce((s, p) => s + p.total, 0))}</b></span><span className="right"><small>{t('Получателей')}</small><b className="big">{recent.length}</b></span></div>}
      {list.slice(0, 40).map(p => {
        const ids = [...new Set(p.out.map(o => cat(o.cat).id))], c = cat(p.out.at(-1)!.cat).id, one = ids.length === 1 ? c : '';
        const chips = one && one !== 'transfer' && !FAST.includes(one) ? [one, ...FAST] : FAST;
        return (
          <section className="card stack" key={p.key}>
            <div className="row"><CatIcon id={c} /><button className="plainbtn grow" onClick={() => openOps({ q: p.name })}><b>{p.name}</b><small>{p.out.length} {plural(p.out.length, 'перевод', 'перевода', 'переводов')}{p.in.length ? ', ' + t('обратно {0}', money(p.in.reduce((s, o) => s + o.amount, 0))) : ''}</small></button><b className="sum">{money(p.total || p.out.reduce((s, o) => s + o.amount, 0))}</b></div>
            <div className="chips wrap" role="group" aria-label={t('За что вы перевели?') + ' ' + p.name}>{chips.map(k => <button key={k} className="chip" aria-pressed={one === k} onClick={() => set(p, one === k ? 'transfer' : k)}>{t(cat(k).name)}</button>)}<button className="chip" onClick={() => setMore(p)}>{t('Другая')}<Icon n="down" s={14} /></button></div>
            {one === 'family' && <RelativePick title={p.name} />}
            <div className="row"><small className="grow">{!one ? t('По-разному: {0}', ids.map(x => t(cat(x).name).toLowerCase()).join(', ')) : HINT[one] ? t(HINT[one]) : ''}</small>{one === 'transfer' && <button className="textbtn" onClick={() => set(p, OWN_RULE)}>{t('Это мой счёт')}</button>}</div>
            {p.out.length > 1 && <button className="textbtn" onClick={() => setEach(p.out[0].title)}><Icon n="split" s={18} />{t('Выбрать для каждого перевода')}</button>}
          </section>
        );
      })}
      <Sheet open={!!more} onClose={() => setMore(null)} title={more?.name ?? ''}><CatGrid label={t('Категория')} ids={OUT.map(x => x.id).filter(x => x !== 'withdraw' && x !== 'fee')} value={more ? cat(more.out.at(-1)!.cat).id : ''} onPick={c => { if (more) set(more, c); setMore(null); }} /></Sheet>
      <Each title={each} onClose={() => setEach(null)} />
    </div>
  );
}
