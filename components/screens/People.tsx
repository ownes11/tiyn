'use client';
import { useMemo } from 'react';
import { useData, useStore } from '../store';
import { Blank, CatIcon, go, Head, openOps, useMoney } from '../ui';
import { cat, OUT, personOf, ruleFor } from '../../lib/categories';
import { OWN_RULE } from '../../lib/import';
import { addMonths, monthOf } from '../../lib/dates';
import { plural } from '../../lib/format';
import { t } from '../../lib/i18n';
import type { Op } from '../../lib/types';

interface P { name: string; key: string; out: Op[]; in: Op[]; total: number }
const KINDS = [['buy', 'Покупка'], ['family', 'Семья'], ['debt', 'Қарыз'], ['gift', 'Подарок']] as const;
const HINT: Record<string, string> = { transfer: 'Пока считается как обычный перевод', family: 'Помощь семье, отдельная категория', debt: 'Не трата. Кто кому должен, видно в разделе «Той и қарыз»', gift: 'Попадёт в подарки в разделе «Той и қарыз»' };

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
    const before = profile.rules, rules = { ...before, [p.key]: c }, was = [...p.out, ...p.in];
    if (c === 'debt') rules['+' + p.key] = 'debt-in';
    else if (c === OWN_RULE) rules['+' + p.key] = OWN_RULE;
    else delete rules['+' + p.key];
    putOps([...p.out.map(o => (c === OWN_RULE ? { ...o, own: 'own' as const } : { ...o, cat: c })), ...p.in.map(o => (c === OWN_RULE ? { ...o, own: 'own' as const } : { ...o, cat: c === 'debt' ? 'debt-in' : o.cat === 'debt-in' ? 'people-in' : o.cat }))]);
    setProfile({ rules });
    say(c === OWN_RULE ? t('{0}: это вы, больше не считаем тратой', p.name) : `${p.name}: ${t(cat(c).name).toLowerCase()}`, () => { putOps(was); setProfile({ rules: before }); });
  };
  const recent = list.filter(p => p.total > 0);

  return (
    <div className="page">
      <Head title={t('Переводы людям')} to="more" />
      <p className="muted">{t('Многие платят за товары и услуги переводом на карту. Отметьте один раз, что это за перевод, и Tiyn применит это ко всем следующим.')}</p>
      {!list.length ? <Blank icon="users" title={t('Переводов пока нет')} text={t('Они появятся после загрузки выписки.')}><button className="btn" onClick={() => go('upload')}>{t('Загрузить выписки')}</button></Blank>
        : <div className="card row"><span><small>{t('Переведено за 3 месяца')}</small><b className="big">{money(recent.reduce((s, p) => s + p.total, 0))}</b></span><span className="right"><small>{t('Получателей')}</small><b className="big">{recent.length}</b></span></div>}
      {list.slice(0, 40).map(p => {
        const c = p.out.at(-1)!.cat, now3 = c === 'transfer' ? '' : ['family', 'debt', 'gift'].includes(c) ? c : 'buy';
        return (
          <section className="card stack" key={p.key}>
            <div className="row"><CatIcon id={c} /><button className="plainbtn grow" onClick={() => openOps({ q: p.name })}><b>{p.name}</b><small>{p.out.length} {plural(p.out.length, 'перевод', 'перевода', 'переводов')}{p.in.length ? ', ' + t('обратно {0}', money(p.in.reduce((s, o) => s + o.amount, 0))) : ''}</small></button><b className="sum">{money(p.total || p.out.reduce((s, o) => s + o.amount, 0))}</b></div>
            <div className="four" role="group" aria-label={p.name}>{KINDS.map(([k, n]) => <button key={k} aria-pressed={now3 === k} onClick={() => set(p, k === 'buy' ? 'market' : k)}>{t(n)}</button>)}</div>
            {now3 === 'buy' ? <select id={'pc-' + p.key} className="field pick" aria-label={t('Категория')} value={c} onChange={e => set(p, e.target.value)}>{OUT.filter(x => !['transfer', 'family', 'debt', 'gift', 'withdraw', 'fee'].includes(x.id)).map(x => <option key={x.id} value={x.id}>{t(x.name)}</option>)}</select>
              : <div className="row"><small className="grow">{t(HINT[c] ?? HINT.transfer)}</small>{!now3 && <button className="textbtn" onClick={() => set(p, OWN_RULE)}>{t('Это мой счёт')}</button>}</div>}
          </section>
        );
      })}
    </div>
  );
}
