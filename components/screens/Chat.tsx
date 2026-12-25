'use client';
import { useEffect, useRef, useState } from 'react';
import { useData, useStore } from '../store';
import { useMoney } from '../ui';
import { QUESTIONS } from '../../lib/answers';
import { t } from '../../lib/i18n';

export function Chat() {
  const { now } = useStore();
  const { ops, profile } = useData();
  const money = useMoney();
  const [asked, setAsked] = useState<string[]>([]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (asked.length) end.current?.scrollIntoView({ block: 'end' }); }, [asked]);
  const mask = (s: string) => (profile.hideSums ? s.replace(/\d[\d\u00a0]*\u00a0₸/g, money(0)) : s);
  return (
    <div className="page chat">
      <h1>{t('Вопросы о тратах')}</h1>
      <p className="info"><span>{t('Здесь готовые вопросы: ответы приложение считает по вашим операциям, без ИИ. Свободного чата с ИИ пока нет.')}</span></p>
      {asked.map((id, i) => {
        const x = QUESTIONS.find(q => q.id === id)!, a = x.run(ops, now);
        return (
          <div className="qa" key={id}>
            <p className="me">{t(x.q)}</p>
            <div className="card"><p>{i === 0 ? profile.name + ', ' + mask(a.text) : mask(a.text.charAt(0).toUpperCase() + a.text.slice(1))}</p>
              {a.rows.length > 0 && <div className="rows">{a.rows.map(r => <div key={r[0]}><span className="grow"><b>{r[0]}</b><small>{mask(r[1])}</small></span><b>{mask(r[2])}</b></div>)}</div>}
              {a.note && <p className="note">{a.note}</p>}</div>
          </div>
        );
      })}
      <div className="asks">{QUESTIONS.filter(q => !asked.includes(q.id)).map(q => <button key={q.id} onClick={() => setAsked([...asked, q.id])}>{t(q.q)}</button>)}
        {asked.length > 0 && <button className="clear" onClick={() => setAsked([])}>{t('Начать заново')}</button>}</div>
      <div ref={end} className="end" />
    </div>
  );
}
