'use client';
import { useEffect, useRef, useState } from 'react';
import { speech, type Recognizer } from '../lib/platform';
import { t } from '../lib/i18n';
import { useStore } from './store';
import { Icon } from './ui';

/** Кнопка микрофона. Там, где браузер не умеет распознавать речь, её просто нет. */
export function Mic({ onText }: { onText: (s: string) => void }) {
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
  return <button type="button" className={on ? 'mic on' : 'mic'} onClick={toggle} aria-pressed={on} aria-label={on ? t('Остановить запись') : t('Сказать голосом')}><Icon n="mic" s={24} /></button>;
}
