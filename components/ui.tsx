'use client';
import type { ReactNode } from 'react';
import type { Op, Own } from '../lib/types';
import { cat, SOURCES } from '../lib/categories';
import { tenge } from '../lib/format';
import { t } from '../lib/i18n';
import { show } from '../lib/report';
import { useStore } from './store';

export const go = (to: string) => { location.hash = to; };
/** Сколько переходов сделано внутри приложения: «Назад» не должна уводить с сайта */
let depth = 0, returning = false;
export const moved = () => { if (returning) { returning = false; depth--; } else depth++; };
export const back = (fallback: string) => { if (depth > 0) { returning = true; history.back(); } else go(fallback); };

/** Поисковый запрос, с которым нужно открыть список операций */
export const preset = { q: '' };
export const openOps = (q: string) => { preset.q = q; go('ops'); };

const PATHS: Record<string, ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  list: <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
  plus: <path d="M12 5v14M5 12h14" />,
  chat: <><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /><path d="M9 11h.01M12 11h.01M15 11h.01" /></>,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  left: <path d="m15 6-6 6 6 6" />,
  right: <path d="m9 6 6 6-6 6" />,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  go: <path d="M5 12h14M13 6l6 6-6 6" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  qr: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2" />,
  file: <><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>,
  cash: <><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6.5 12h.01M17.5 12h.01" /></>,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  bell: <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 21h4" />,
  up: <path d="M4 16l5-5 4 4 7-8M15 7h5v5" />,
  warn: <path d="M12 4 2.5 20h19zM12 10v4M12 17h.01" />,
  cal: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  upload: <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />,
  camera: <><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13" r="3.5" /></>,
  repeat: <path d="M17 3l3 3-3 3M20 6H8a4 4 0 0 0-4 4v1M7 21l-3-3 3-3M4 18h12a4 4 0 0 0 4-4v-1" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
};
export const Icon = ({ n, s = 24, w = 2 }: { n: string; s?: number; w?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[n]}</svg>
);

export const Coin = ({ children, size = 44 }: { children: ReactNode; size?: number }) => (
  <span className="coin" style={{ width: size, height: size, fontSize: size * 0.38 }}>{children}</span>
);

export function Head({ title, to, right }: { title: string; to: string; right?: ReactNode }) {
  return (
    <header className="head">
      <button className="ico" onClick={() => back(to)} aria-label={t('Назад')}><Icon n="left" /></button>
      <h1>{title}</h1>{right}
    </header>
  );
}

export function Seg<T extends string>({ items, value, onPick, label }: { items: [T, string][]; value: T; onPick: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {items.map(([k, n]) => <button key={k} aria-pressed={k === value} onClick={() => onPick(k)}>{n}</button>)}
    </div>
  );
}

export function Chips<T extends string>({ items, value, onPick, label, wrap }: { items: [T, string][]; value: T; onPick: (v: T) => void; label: string; wrap?: boolean }) {
  return (
    <div className={wrap ? 'chips wrap' : 'chips'} role="group" aria-label={label}>
      {items.map(([k, n]) => <button key={k} className="chip" aria-pressed={k === value} onClick={() => onPick(k)}>{n}</button>)}
    </div>
  );
}

export function Switch({ on, onChange, title, hint }: { on: boolean; onChange: (v: boolean) => void; title: string; hint: string }) {
  return (
    <button className="switchrow" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span className="grow"><b>{title}</b><small>{hint}</small></span><span className="switch" aria-hidden="true" />
    </button>
  );
}

export function LangSeg() {
  const { lang, pickLang } = useStore();
  return <div className="lang"><Seg label="Тіл / Язык" value={lang} onPick={pickLang} items={[['ru', 'РУС'], ['kk', 'ҚАЗ']]} /></div>;
}

/** Деньги с учётом настройки «Скрыть суммы» */
export function useMoney() {
  const hide = useStore().data?.profile.hideSums;
  return (n: number) => (hide ? '•••••\u00a0₸' : tenge(n));
}

const WHY: Record<Own, string> = { own: 'между своими счетами', loan: 'получен кредит', cashin: 'внесение наличных', refund: 'возврат покупки' };
export function OpRow({ op, meta }: { op: Op; meta?: string }) {
  const money = useMoney(), src = t(SOURCES[op.source]), off = op.own || op.excluded;
  return (
    <a className={off ? 'op off' : 'op'} href={'#edit-' + op.id}>
      <span className={'dot ' + op.source}>{op.title.replace(/^Перевод:\s*/, '').charAt(0).toUpperCase()}</span>
      <span className="grow">
        <span className="t">{show(op.title)}</span>
        <small>{op.own ? t(WHY[op.own]) : t(cat(op.cat).name)}{op.excluded && ' · ' + t('не в аналитике')}{meta ? ' · ' + (op.source === 'cash' ? src.toLowerCase() : src) + ' · ' + meta : <span className={'tag ' + op.source}>{src}</span>}</small>
      </span>
      <span className={op.kind === 'in' && !off ? 'sum in' : 'sum'}>{op.kind === 'in' ? '+' : '−'}{money(op.amount)}</span>
    </a>
  );
}

/** Строка-ссылка с иконкой слева */
export function Way({ to, icon, tone = 'b', title, hint, badge }: { to: string; icon: string; tone?: string; title: string; hint: string; badge?: number }) {
  return <a className="way" href={'#' + to}><span className={'round ' + tone}><Icon n={icon} s={22} /></span><span className="grow"><b>{title}</b><small>{hint}</small></span>{badge ? <span className="badge">{badge}</span> : null}<Icon n="right" s={18} /></a>;
}

export function Nav({ at }: { at: string }) {
  const items = [['home', 'home', t('Главная')], ['ops', 'list', t('Операции')], ['add', 'plus', t('Добавить')], ['chat', 'chat', t('Вопросы')], ['stats', 'chart', t('Аналитика')]];
  return (
    <nav className="nav" aria-label={t('Главное меню')}>
      {items.map(([to, icon, name]) => (
        <a key={to} href={'#' + to} aria-current={at === to ? 'page' : undefined} className={to === 'add' ? 'add' : ''}>
          {to === 'add' ? <Coin size={52}><Icon n="plus" s={22} w={2.5} /></Coin> : <Icon n={icon} />}{name}
        </a>
      ))}
    </nav>
  );
}
