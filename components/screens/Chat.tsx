'use client';
import { useEffect, useRef, useState } from 'react';
import { useData, useStore } from '../store';
import { Head, Icon, useMask } from '../ui';
import { QUESTIONS } from '../../lib/answers';
import { t } from '../../lib/i18n';
import { isPreview } from '../../lib/platform';

export function Chat() {
  const { now } = useStore();
  const { ops, profile } = useData();
  const mask = useMask();
  const [asked, setAsked] = useState<string[]>([]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (asked.length) end.current?.scrollIntoView({ block: 'end' }); }, [asked]);
  return (
    <div className="page">
      <Head title={t('Вопросы о тратах')} to="more" />
      <p className="info"><Icon n="info" s={20} /><span>{isPreview ? t('Здесь готовые вопросы: ответы приложение считает по вашим операциям, без ИИ. Свой вопрос можно задать ИИ-помощнику.') : t('Здесь готовые вопросы: ответы приложение считает по вашим операциям, без ИИ.')}</span></p>
      {asked.map((id, i) => {
        const x = QUESTIONS.find(q => q.id === id)!, a = x.run(ops, now);
        return (
          <div className="qa" key={id}>
            <p className="ask">{t(x.q)}</p>
            <div className="card"><p>{i === 0 ? profile.name + ', ' + mask(a.text) : mask(a.text.charAt(0).toUpperCase() + a.text.slice(1))}</p>
              {a.rows.length > 0 && <div className="rows">{a.rows.map(r => <div key={r[0]}><span className="grow"><b>{r[0]}</b><small>{mask(r[1])}</small></span><b>{mask(r[2])}</b></div>)}</div>}
              {a.note && <p className="note">{a.note}</p>}</div>
          </div>
        );
      })}
      <div className="asks">{QUESTIONS.filter(q => !asked.includes(q.id)).map(q => <button key={q.id} onClick={() => setAsked([...asked, q.id])}>{t(q.q)}</button>)}
        {asked.length > 0 && <button className="clear2" onClick={() => setAsked([])}>{t('Начать заново')}</button>}</div>
      <div ref={end} className="end" />
    </div>
  );
}
