'use client';
import { useEffect, useRef, useState } from 'react';
import { t } from '../lib/i18n';
import { Icon } from './ui';

const SIZE = 4;
/** Клавиатура для кода. Цифры можно набирать и на обычной клавиатуре. */
export function PinPad({ onDone, off, bad }: { onDone: (pin: string) => void; off?: boolean; bad?: boolean }) {
  const [pin, setPin] = useState('');
  const now = useRef({ pin, off, onDone });
  now.current = { pin, off, onDone };
  const put = (k: string) => {
    const { pin: p, off: no, onDone: done } = now.current;
    if (no) return;
    if (k === 'x') { now.current.pin = p.slice(0, -1); return setPin(now.current.pin); }
    if (p.length >= SIZE) return;
    const next = p + k;
    now.current.pin = next; setPin(next);
    if (next.length === SIZE) setTimeout(() => { now.current.pin = ''; setPin(''); done(next); }, 120);
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (/^\d$/.test(e.key)) put(e.key); else if (e.key === 'Backspace') put('x'); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
  return (
    <>
      <div className={bad && !pin ? 'pin bad' : 'pin'} role="img" aria-label={t('Введено цифр: {0} из {1}', pin.length, SIZE)}>{Array.from({ length: SIZE }, (_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}</div>
      <div className="pad">{['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(k => <button key={k} type="button" disabled={off} onClick={() => put(k)}>{k}</button>)}<span className="none" /><button type="button" disabled={off} onClick={() => put('0')}>0</button><button type="button" className="none" disabled={off} onClick={() => put('x')} aria-label={t('Стереть')}><Icon n="back" s={28} /></button></div>
    </>
  );
}

/** Новый код: придумать и повторить */
export function NewPin({ onSet }: { onSet: (pin: string) => void }) {
  const [first, setFirst] = useState(''), [bad, setBad] = useState(false), [busy, setBusy] = useState(false);
  const done = (p: string) => {
    if (!first) { setFirst(p); setBad(false); return; }
    if (p !== first) { setFirst(''); setBad(true); return; }
    setBusy(true); onSet(p);
  };
  return <><p className={bad ? 'err center' : 'center'} role="status">{busy ? t('Шифруем данные…') : bad ? t('Коды не совпали. Придумайте ещё раз.') : first ? t('Повторите код') : t('Придумайте 4 цифры')}</p><PinPad key={first} onDone={done} off={busy} bad={bad} /></>;
}
