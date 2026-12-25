'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { newId, useData, useDraft, useStore } from '../store';
import { Chips, go, Icon, Way } from '../ui';
import { parseQuick } from '../../lib/quick';
import { catsFor, SOURCES } from '../../lib/categories';
import { plural, tenge } from '../../lib/format';
import { speech, type Recognizer } from '../../lib/platform';
import { t } from '../../lib/i18n';
import type { Source } from '../../lib/types';

interface Q { text: string; source: Source; cats: Record<number, string> }
/** Кнопка микрофона. Там, где браузер не умеет распознавать речь, её просто нет. */
function Mic({ onText }: { onText: (s: string) => void }) {
  const { lang, say } = useStore();
  const [can, setCan] = useState(false), [on, setOn] = useState(false);
  const rec = useRef<Recognizer | null>(null);
  useEffect(() => { setCan(!!speech()); return () => rec.current?.stop(); }, []);
  if (!can) return null;
  const toggle = () => {
    if (on) return rec.current?.stop();
    const r = new (speech()!)();
    r.lang = lang === 'kk' ? 'kk-KZ' : 'ru-RU'; r.interimResults = true;
    r.onresult = e => onText(Array.from(e.results, x => x[0].transcript).join(' ').trim());
    r.onerror = e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') { setCan(false); say(t('Микрофон здесь недоступен. Напишите словами или используйте микрофон на клавиатуре.')); }
      else if (e.error !== 'aborted') say(t('Не расслышали. Попробуйте ещё раз.'));
    };
    r.onend = () => setOn(false);
    rec.current = r; setOn(true);
    try { r.start(); } catch { setOn(false); }
  };
  return <button className={on ? 'mic on' : 'mic'} onClick={toggle} aria-pressed={on} aria-label={on ? t('Остановить запись') : t('Сказать голосом')}><Icon n="mic" s={22} /></button>;
}

export function Add() {
  const { now, putOps, deleteOps, say } = useStore();
  const { profile } = useData();
  const [d, set, clear] = useDraft<Q>('quick', { text: '', source: 'cash', cats: {} });
  const found = useMemo(() => parseQuick(d.text, profile.rules).map((x, i) => ({ ...x, cat: d.cats[i] && catsFor(x.kind).some(c => c.id === d.cats[i]) ? d.cats[i] : x.cat })), [d, profile.rules]);
  const save = () => {
    const ops = found.map((x, i) => ({ ...x, id: newId() + i, source: d.source, date: now, note: '', excluded: false, createdAt: Date.now() + i }));
    putOps(ops);
    clear();
    const n = ops.length;
    say(n === 1 ? t('Записали') : t('Записали {0} {1}', n, plural(n, 'операцию', 'операции', 'операций')), () => { deleteOps(ops.map(o => o.id)); say(t('Отменили')); }, t('Отменить'));
    go('home');
  };
  return (
    <div className="page">
      <h1>{t('Добавить')}</h1>
      <a className="way dark" href="#upload"><span className="round b"><Icon n="file" /></span><span className="grow"><b>{t('Выписки из банка (PDF)')}</b><small>{t('Kaspi и Halyk сразу. Все операции и полный разбор месяца')}</small></span><Icon n="right" s={18} /></a>
      <Way to="receipt" icon="qr" title={t('Чек')} hint={t('QR-код или фото: сумма, дата и товары')} />
      <section className="card stack">
        <label htmlFor="quick"><b>{t('Наличные: скажите или напишите')}</b></label>
        <div className="inline top"><textarea id="quick" className="field" rows={2} placeholder={t('такси 1500 и шаурма 1200')} value={d.text} onChange={e => set({ ...d, text: e.target.value, cats: {} })} /><Mic onText={text => set({ ...d, text, cats: {} })} /></div>
        {!d.text.trim() && <small>{t('Можно несколько трат сразу, суммы цифрами или словами: «кофе девятьсот».')}</small>}
        {d.text.trim() && !found.length && <small>{t('Допишите сумму, например «кофе 900»')}</small>}
        {found.map((x, i) => (
          <div className="found" key={i}>
            <span className="grow"><b>{x.title}</b>
              <select id={'fcat-' + i} aria-label={t('Категория: {0}', x.title)} value={x.cat} onChange={e => set({ ...d, cats: { ...d.cats, [i]: e.target.value } })}>{catsFor(x.kind).map(c => <option key={c.id} value={c.id}>{t(c.name)}</option>)}</select></span>
            <span className={x.kind === 'in' ? 'sum in' : 'sum'}>{x.kind === 'in' ? '+' : '−'}{tenge(x.amount)}</span>
          </div>
        ))}
        {found.length > 0 && <>
          <Chips label={t('Откуда деньги')} value={d.source} onPick={source => set({ ...d, source })} items={(Object.keys(SOURCES) as Source[]).map(s => [s, t(SOURCES[s])] as [Source, string])} />
          <button className="btn" onClick={save}>{found.length === 1 ? t('Записать на сегодня') : t('Записать все {0} на сегодня', found.length)}</button></>}
      </section>
      <Way to="manual" icon="cash" tone="g" title={t('Ввести по полям')} hint={t('Расход или доход, калькулятор, валюта, другая дата')} />
      <p className="info"><span><b>{t('Как это работает')}</b><br />{t('Tiyn сам убирает дубли и переводы между вашими счетами, а каждой трате подбирает категорию. Категорию всегда можно поправить, и Tiyn её запомнит.')}</span></p>
    </div>
  );
}
