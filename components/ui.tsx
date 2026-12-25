'use client';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Op, Own } from '../lib/types';
import { alerts } from '../lib/alerts';
import { cat, SOURCES } from '../lib/categories';
import { tenge } from '../lib/format';
import { t } from '../lib/i18n';
import { show } from '../lib/report';
import { pending } from '../lib/review';
import { CATS, UI } from './icons';
import { useStore } from './store';

export const go = (to: string) => { location.hash = to; };
/** Сколько переходов сделано внутри приложения: «Назад» не должна уводить с сайта */
let depth = 0, returning = false;
export const moved = () => { if (returning) { returning = false; depth--; } else depth++; };
export const back = (fallback: string) => { if (depth > 0) { returning = true; history.back(); } else go(fallback); };

/** С каким поиском и фильтром открыть список операций */
export const preset = { q: '', cat: '', month: '' };
export const openOps = (p: Partial<typeof preset>) => { Object.assign(preset, { q: '', cat: '', month: '' }, p); go('ops'); };

export const Icon = ({ n, s = 24 }: { n: string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d={UI[n]} /></svg>
);
const LETTER = { kaspi: 'K', halyk: 'H', cash: '₸' } as const;
/** Цветной значок категории, в углу буква банка */
export const CatIcon = ({ id, s = 44, src }: { id: string; s?: number; src?: Op['source'] }) => (
  <span className="tilei" style={{ '--c': cat(id).color, width: s, height: s, borderRadius: s * 0.32 } as React.CSSProperties}>
    <svg width={s * 0.52} height={s * 0.52} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d={CATS[cat(id).id]} /></svg>
    {src && <i className={'src ' + src} aria-hidden="true">{LETTER[src]}</i>}
  </span>
);
export const Logo = ({ s = 36 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="14" fill="#007857" /><rect x="11" y="11.5" width="26" height="5.6" rx="2.8" fill="#8BEBC1" /><path d="M13.8 20.6h20.4a2.8 2.8 0 0 1 0 5.6h-7.4v9.6a2.8 2.8 0 0 1-5.6 0v-9.6h-7.4a2.8 2.8 0 0 1 0-5.6z" fill="#fff" /></svg>
);
/** Узор из тонких линий, как на банкнотах */
const ROSE = Array.from({ length: 16 }, (_, k) => {
  let d = '';
  for (let i = 0; i <= 240; i++) { const a = (i / 240) * Math.PI * 2, r = 118 + 46 * Math.cos(9 * a + (k * Math.PI) / 8) + 26 * Math.cos(4 * a - (k * Math.PI) / 8); d += (i ? 'L' : 'M') + (200 + r * Math.cos(a)).toFixed(1) + ' ' + (200 + r * Math.sin(a)).toFixed(1); }
  return d + 'Z';
}).join('');
export const Guilloche = () => <svg className="guil" viewBox="0 0 400 400" aria-hidden="true"><path d={ROSE} /></svg>;

/** Значок профиля в правом верхнем углу каждой страницы: ведёт в профиль и ко всем разделам */
export function Me({ news = true }: { news?: boolean }) {
  const name = useStore().data?.profile.name ?? '', b = useBadges(), fresh = b.sort + (news ? b.news : 0) > 0;
  return <a className="mebtn" href="#more" aria-label={t('Профиль и все разделы') + (fresh ? ', ' + t('есть новое') : '')}><span className="ava">{name.charAt(0)}</span>{fresh && <i className="spot" />}</a>;
}
/** Верх страниц из главного меню */
export const Top = ({ title }: { title: string }) => <header className="row tophead"><h1>{title}</h1><Me /></header>;
/** Верх остальных страниц: «Назад», название и значок профиля */
export function Head({ title, to, right, me = true }: { title: string; to: string; right?: ReactNode; me?: boolean }) {
  return (
    <header className="head">
      <button className="ico" onClick={() => back(to)} aria-label={t('Назад')}><Icon n="left" s={20} /></button>
      <h1>{title}</h1>{right}{me && <Me />}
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
  const ref = useRef<HTMLDivElement>(null);
  // Выбранная кнопка не должна прятаться за краем
  useEffect(() => { const box = ref.current!, el = box.querySelector<HTMLElement>('[aria-pressed=true]'); if (el && !wrap) box.scrollTo({ left: el.offsetLeft - box.offsetLeft - (box.clientWidth - el.offsetWidth) / 2 }); }, [value, wrap]);
  return (
    <div ref={ref} className={wrap ? 'chips wrap' : 'chips'} role="group" aria-label={label}>
      {items.map(([k, n]) => <button key={k} className="chip" aria-pressed={k === value} onClick={() => onPick(k)}>{n}</button>)}
    </div>
  );
}
/** Категории крупными кнопками со значками */
export function CatGrid({ ids, value, onPick, label, more }: { ids: string[]; value?: string; onPick: (id: string) => void; label: string; more?: () => void }) {
  return (
    <div className="catgrid" role="group" aria-label={label}>
      {ids.map(id => <button key={id} aria-pressed={value === undefined ? undefined : value === id} onClick={() => onPick(id)}><CatIcon id={id} s={40} />{t(cat(id).name)}</button>)}
      {more && <button onClick={more}><span className="tilei more"><Icon n="more" s={22} /></span>{t('Другая')}</button>}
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
/** То же для готовых фраз, где сумма уже внутри текста */
export function useMask() {
  const hide = useStore().data?.profile.hideSums;
  return (s: string) => (hide ? s.replace(/\d[\d\u00a0]*(,\d\d)?\u00a0₸/g, '•••••\u00a0₸') : s);
}

const WHY: Record<Own, string> = { own: 'между своими счетами', loan: 'получен кредит', cashin: 'внесение наличных', refund: 'возврат покупки' };
export function OpRow({ op, meta }: { op: Op; meta?: string }) {
  const money = useMoney(), off = op.own || op.excluded;
  return (
    <a className={off ? 'op off' : 'op'} href={'#edit-' + op.id}>
      <CatIcon id={op.cat} src={op.source} />
      <span className="grow">
        <span className="t">{show(op.title)}</span>
        <small>{op.own ? t(WHY[op.own]) : op.soft ? t('Примерно: {0}', t(cat(op.cat).name).toLowerCase()) : t(cat(op.cat).name)}{op.excluded && ', ' + t('не в аналитике')}{meta && ', ' + meta}<span className="sr"> {t(SOURCES[op.source])}</span></small>
      </span>
      <span className={op.kind === 'in' && !off ? 'sum in' : 'sum'}>{op.kind === 'in' ? '+' : '−'}{money(op.amount)}</span>
    </a>
  );
}

/** Категория или место с полоской: длина показывает долю от самой большой строки */
export function Rank({ id, title, sum, hint, part, onClick }: { id: string; title: string; sum: string; hint: string; part: number; onClick: () => void }) {
  return (
    <button className="rank" onClick={onClick}><CatIcon id={id} />
      <span className="grow"><span><span>{title}</span><b>{sum}</b></span><span className="track"><i style={{ width: Math.max(2, part * 100) + '%' }} /></span><small>{hint}</small></span></button>
  );
}

/** Строка-ссылка с иконкой слева */
export function Way({ to, icon, tone = '', title, hint, badge, solo, main }: { to: string; icon: string; tone?: string; title: string; hint?: string; badge?: number; solo?: boolean; main?: boolean }) {
  return <a className={'way' + (solo ? ' solo' : '') + (main ? ' main' : '')} href={'#' + to}><span className={'round ' + tone}><Icon n={icon} s={22} /></span><span className="grow"><b>{title}</b>{hint && <small>{hint}</small>}</span>{badge ? <span className="badge">{badge > 99 ? '99+' : badge}</span> : null}<Icon n="right" s={16} /></a>;
}

export function Blank({ icon, title, text, children }: { icon: string; title: string; text: string; children?: ReactNode }) {
  return <div className="blank"><span className="round"><Icon n={icon} s={34} /></span><h2>{title}</h2><p>{text}</p>{children}</div>;
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}>
      {open && <div className="sheetin"><div className="row"><h2>{title}</h2><button className="ico" onClick={onClose} aria-label={t('Закрыть')}><Icon n="x" s={18} /></button></div>{children}</div>}
    </dialog>
  );
}

export function useBadges() {
  const { data, now } = useStore();
  const ops = data?.ops, profile = data?.profile;
  return useMemo(() => ops && profile ? { news: alerts(ops, profile, now).filter(a => !profile.seen.includes(a.id)).length, sort: pending(ops, profile.rules).length } : { news: 0, sort: 0 }, [ops, profile, now]);
}

export const SERVICES = [
  ['money', 'Деньги', [['limits', 'target', '', 'Лимиты', 'Сколько можно тратить в месяц и по категориям'], ['plans', 'repeat', '', 'Регулярные платежи', 'Подписки, рассрочки, аренда'], ['cash', 'cash', '', 'Наличные', 'Куда ушли снятые деньги'], ['toi', 'gift', '', 'Той и қарыз', 'Подарки на тои, кто кому должен']]],
  ['clean', 'Точность', [['upload', 'file', '', 'Выписки', 'Загруженные файлы и периоды'], ['review', 'magic', '', 'Разобрать траты', 'Места и переводы, про которые Tiyn не знает'], ['people', 'users', '', 'Переводы людям', 'За что вы переводите и кому']]],
  ['help', 'Помощь', [['chat', 'chat', '', 'Вопросы о тратах', 'Готовые ответы по вашим операциям'], ['alerts', 'bell', '', 'Уведомления', 'Что новое и о чём сообщать'], ['profile', 'gear', '', 'Настройки', 'Имя, язык, тема, код-пароль, резервная копия']]],
] as const;

export function Nav({ at }: { at: string }) {
  const items = [['home', t('Главная')], ['ops', t('Операции')], ['add', t('Добавить')], ['stats', t('Аналитика')], ['ai', t('ИИ')]] as const;
  const icon = { home: 'home', ops: 'list', add: 'plus', stats: 'chart', ai: 'ai' };
  return (
    <nav className="nav" aria-label={t('Главное меню')}>
      {items.map(([to, name]) => (
        <a key={to} href={'#' + to} aria-current={at === to ? 'page' : undefined} className={to === 'add' ? 'add' : ''} aria-label={to === 'add' ? name : to === 'ai' ? t('ИИ-помощник') : undefined}>
          {to === 'add' ? <span><Icon n="plus" s={24} /></span> : <><Icon n={icon[to] + (at === to ? 'On' : '')} />{name}</>}
        </a>
      ))}
    </nav>
  );
}
/** Меню слева на компьютере */
export function Side({ at }: { at: string }) {
  const { news, sort } = useBadges(), num: Record<string, number> = { alerts: news, review: sort };
  const link = (to: string, icon: string, name: string) => <a key={to} href={'#' + to} aria-current={at === to ? 'page' : undefined}><Icon n={icon} s={22} />{name}{num[to] ? <span className="badge">{num[to] > 99 ? '99+' : num[to]}</span> : null}</a>;
  return (
    <nav className="side" aria-label={t('Главное меню')}>
      <a className="logo" href="#home"><Logo />Tiyn</a>
      <a className="btn" href="#add"><Icon n="plus" s={18} />{t('Добавить')}</a>
      {link('home', 'home', t('Главная'))}{link('ops', 'list', t('Операции'))}{link('stats', 'chart', t('Аналитика'))}{link('ai', 'ai', t('ИИ-помощник'))}
      {SERVICES.map(([id, , list]) => <div key={id}><hr />{list.map(x => link(x[0], x[1], t(x[3])))}</div>)}
    </nav>
  );
}

/** Ширина блока на экране: график рисуем под неё, чтобы подписи не сжимались */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null), [w, set] = useState(0);
  useEffect(() => { const el = ref.current!, o = new ResizeObserver(() => set(Math.round(el.clientWidth))); o.observe(el); set(Math.round(el.clientWidth)); return () => o.disconnect(); }, []);
  return [ref, w] as const;
}
/** Как копились траты с начала месяца: сплошная линия — этот месяц, пунктир — прошлый */
export function Pace({ days, cur, was, limit, label, prevName, curName }: { days: number; cur: number[]; was: number[] | null; limit: number; label: string; prevName: string; curName: string }) {
  const money = useMoney(), [ref, w] = useWidth(), [at, setAt] = useState<number | null>(null), h = 132, base = h - 20;
  const top = Math.max(1, ...cur, ...(was ?? [])), lim = limit && limit < top * 1.7 ? limit : 0, max = Math.max(top, lim) * 1.06;
  const x = (i: number) => 5 + (i / (days - 1)) * (w - 10), y = (v: number) => base - (v / max) * (base - 8);
  const line = (a: number[]) => a.slice(0, days).map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('');
  const move = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.min(days - 1, Math.max(0, Math.round(((e.clientX - r.left - 5) / (w - 10)) * (days - 1))))); };
  const last = cur.length - 1, i = at ?? last, d = line(cur);
  return (
    <>
      <div className="pacebox" ref={ref} style={{ height: h }}>
        {w > 0 && <svg className="pace" width={w} height={h} role="img" aria-label={label} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)}>
          {lim > 0 && <path className="lim" d={`M5 ${y(lim)}H${w - 5}`} />}
          {was && <path className="was" d={line(was)} />}
          <path className="fill" d={`${d}L${x(last)} ${base}L5 ${base}Z`} />
          <path className="cur" d={d} pathLength={1} />
          {at !== null && <path className="cross" d={`M${x(at)} 4V${base}`} />}
          {i <= last && <circle className="now" cx={x(i)} cy={y(cur[i])} r={6} />}
          <text x={5} y={h - 3}>1</text><text x={x(14)} y={h - 3} textAnchor="middle">15</text><text x={w - 5} y={h - 3} textAnchor="end">{days}</text>
        </svg>}
        {at !== null && <div className="tip" style={{ left: Math.min(w - 78, Math.max(78, x(at))) }}><b>{t('К {0} числу', at + 1)}</b>{at <= last && <div>{curName}: {money(cur[at])}</div>}{was && <div>{prevName}: {money(was[Math.min(at, was.length - 1)])}</div>}</div>}
      </div>
      <div className="keyline"><span><i />{curName}</span>{was && <span><i className="w" />{prevName}</span>}{lim > 0 && <span><i className="l" />{t('Лимит')}</span>}</div>
    </>
  );
}
