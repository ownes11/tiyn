'use client';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
/** Отмечает переход и отвечает, был ли он возвратом по кнопке «Назад» */
export const moved = () => { const home = returning; returning = false; depth += home ? -1 : 1; return home; };
export const back = (fallback: string) => { if (depth > 0) { returning = true; history.back(); } else go(fallback); };

/** С каким поиском и фильтром открыть список операций */
export const preset = { q: '', cat: '', month: '', src: '' as '' | Op['source'] };
export const openOps = (p: Partial<typeof preset>) => { Object.assign(preset, { q: '', cat: '', month: '', src: '' }, p); go('ops'); };

/** Значок. У двухтоновых до черты записана полупрозрачная часть */
export function Icon({ n, s = 24 }: { n: string; s?: number }) {
  const [a, b] = UI[n].split('|');
  return <svg width={s} height={s} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">{b && <path d={a} opacity=".24" />}<path d={b ?? a} /></svg>;
}
const LETTER = { kaspi: 'K', halyk: 'H', cash: '₸' } as const;
/** Цветной значок категории, в углу буква банка */
export const CatIcon = ({ id, s = 44, src }: { id: string; s?: number; src?: Op['source'] }) => (
  <span className="tilei" style={{ '--c': cat(id).color, width: s, height: s, borderRadius: s * 0.32 } as React.CSSProperties}>
    <svg width={s * 0.52} height={s * 0.52} viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path d={CATS[cat(id).id]} /></svg>
    {src && <i className={'src ' + src} aria-hidden="true">{LETTER[src]}</i>}
  </span>
);
/** Знак ₸: золотая черта над белой буквой, как солнце над горизонтом */
export const Logo = ({ s = 36 }: { s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="15" fill="#2747E6" /><rect x="11" y="11.5" width="26" height="5.6" rx="2.8" fill="#FFC955" /><path d="M13.8 20.6h20.4a2.8 2.8 0 0 1 0 5.6h-7.4v9.6a2.8 2.8 0 0 1-5.6 0v-9.6h-7.4a2.8 2.8 0 0 1 0-5.6z" fill="#fff" /></svg>
);
/** Звёзды стоят на одних и тех же местах, поэтому сервер и браузер рисуют одинаково */
const STARS = Array.from({ length: 64 }, (_, i) => {
  const r = (k: number) => { const v = Math.sin((i + 1) * k) * 43758.5453; return v - Math.floor(v); };
  const x = Math.round(r(12.9898) * 800), y = Math.round(r(78.233) ** 1.3 * 420);
  // Там, где стоит текст, остаются только самые мелкие звёзды, чтобы их не принимали за точки
  return x < 520 && y > 50 && y < 330 ? [x, y, 0.6, 0.35] as const : [x, y, [0.7, 0.7, 0.9, 1.2, 1.7][Math.floor(r(37.719) * 5)], [0.3, 0.5, 0.75, 0.95][Math.floor(r(93.989) * 4)]] as const;
});
export const Stars = () => <svg className="stars" viewBox="0 0 800 420" preserveAspectRatio="xMidYMin slice" aria-hidden="true">{STARS.map(([x, y, r, o], i) => <circle key={i} cx={x} cy={y} r={r} opacity={o} />)}</svg>;

/** Число, которое добегает от прежнего значения до нового */
export function Roll({ to, from = to }: { to: number; from?: number }) {
  const money = useMoney(), [v, set] = useState(from), shown = useRef(from);
  useEffect(() => {
    const a = shown.current, start = performance.now(), ms = 900;
    if (a === to) return;
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) { shown.current = to; return set(to); }
    let id = requestAnimationFrame(function step(now) {
      const p = Math.min(1, Math.max(0, (now - start) / ms)), x = p === 1 ? to : Math.round(a + (to - a) * (1 - (1 - p) ** 4));
      shown.current = x; set(x);
      if (p < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [to]);
  return <>{money(v)}</>;
}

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
    <div className="seg" role="group" aria-label={label} style={{ '--n': items.length, '--i': Math.max(0, items.findIndex(x => x[0] === value)) } as React.CSSProperties}>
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
        <small>{op.own ? t(WHY[op.own]) : op.soft ? t('Примерно: {0}', t(cat(op.cat).name).toLowerCase()) : t(cat(op.cat).name)}{op.excluded && ', ' + t('не в аналитике')}{op.part ? ', ' + t('часть операции') : op.full ? ', ' + t('остаток от {0}', money(op.full)) : ''}{meta && ', ' + meta}<span className="sr"> {t(SOURCES[op.source])}</span></small>
      </span>
      <span className={op.kind === 'in' && !off ? 'sum in' : 'sum'}>{op.kind === 'in' ? '+' : '−'}{money(op.amount)}</span>
    </a>
  );
}

/** Категория или место с полоской: длина показывает долю от самой большой строки */
export function Rank({ id, title, sum, hint, part, onClick }: { id: string; title: string; sum: string; hint: string; part: number; onClick: () => void }) {
  return (
    <button className="rank" style={{ '--c': cat(id).color } as React.CSSProperties} onClick={onClick}><CatIcon id={id} />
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

/** Панель снизу. Закрывается кнопкой, нажатием мимо, клавишей Esc и движением вниз за верхний край */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), from = useRef(0), [stay, setStay] = useState(open);
  // Содержимое остаётся на месте, пока панель уезжает
  if (open && !stay) setStay(true);
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) { d.style.translate = ''; d.showModal(); }
    if (open) return;
    if (d.open) d.close();
    const id = setTimeout(() => setStay(false), 320);
    return () => clearTimeout(id);
  }, [open]);
  const drag = {
    onPointerDown: (e: React.PointerEvent) => { if ((e.target as Element).closest('button')) return; from.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); ref.current!.dataset.drag = ''; },
    onPointerMove: (e: React.PointerEvent) => { if ('drag' in ref.current!.dataset) ref.current!.style.translate = `0 ${Math.max(0, e.clientY - from.current)}px`; },
    onPointerUp: (e: React.PointerEvent) => { const d = ref.current!; if (!('drag' in d.dataset)) return; delete d.dataset.drag; d.style.translate = ''; if (e.clientY - from.current > 90) onClose(); },
    onPointerCancel: () => { const d = ref.current!; delete d.dataset.drag; d.style.translate = ''; },
  };
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onClose={onClose} onClick={e => { if (e.target === ref.current) onClose(); }}>
      {stay && <div className="sheetin"><div className="row grab" {...drag}><h2>{title}</h2><button className="ico" onClick={onClose} aria-label={t('Закрыть')}><Icon n="x" s={18} /></button></div>{children}</div>}
    </dialog>
  );
}

export function useBadges() {
  const { data, now } = useStore();
  const ops = data?.ops, profile = data?.profile;
  return useMemo(() => ops && profile ? { news: alerts(ops, profile, now).filter(a => !profile.seen.includes(a.id)).length, sort: pending(ops, profile.rules).length } : { news: 0, sort: 0 }, [ops, profile, now]);
}

export const SERVICES = [
  ['money', 'Деньги', [['limits', 'target', 'g1', 'Лимиты', 'Сколько можно тратить в месяц и по категориям'], ['plans', 'repeat', 'g1', 'Регулярные платежи', 'Подписки, рассрочки, аренда'], ['family', 'heart', 'g1', 'Семья', 'Сколько уходит мужу, жене, детям и родителям'], ['work', 'work', 'g1', 'Работа', 'Траты, связанные с работой'], ['cash', 'cash', 'g1', 'Наличные', 'Куда ушли снятые деньги'], ['toi', 'gift', 'g1', 'Той и қарыз', 'Подарки на тои, кто кому должен']]],
  ['clean', 'Точность', [['upload', 'file', 'g2', 'Выписки', 'Загруженные файлы и периоды'], ['review', 'magic', 'g2', 'Разобрать траты', 'Места и переводы, про которые Tiyn не знает'], ['people', 'users', 'g2', 'Переводы людям', 'За что вы переводите и кому']]],
  ['help', 'Помощь', [['chat', 'chat', 'g3', 'Вопросы о тратах', 'Готовые ответы по вашим операциям'], ['alerts', 'bell', 'g3', 'Уведомления', 'Что новое и о чём сообщать'], ['profile', 'gear', 'g3', 'Настройки', 'Имя, язык, тема, код-пароль, резервная копия']]],
] as const;

export function Nav({ at }: { at: string }) {
  const items = [['home', t('Главная')], ['ops', t('Операции')], ['add', t('Добавить')], ['stats', t('Аналитика')], ['ai', t('ИИ')]] as const;
  const icon = { home: 'home', ops: 'list', add: 'plus', stats: 'chart', ai: 'ai' }, ref = useRef<HTMLElement>(null);
  // Подсветка переезжает к выбранному разделу
  useLayoutEffect(() => {
    const el = ref.current!, put = () => { const a = el.querySelector<HTMLElement>('[aria-current]:not(.add)'); el.style.setProperty('--on', a ? '1' : '0'); if (a) { el.style.setProperty('--x', a.offsetLeft + 'px'); el.style.setProperty('--w', a.offsetWidth + 'px'); } };
    put();
    const o = new ResizeObserver(put); o.observe(el);
    return () => o.disconnect();
  }, [at]);
  return (
    <nav className="nav" ref={ref} aria-label={t('Главное меню')}>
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
  useEffect(() => { const el = ref.current!, put = () => { if (el.clientWidth) set(Math.round(el.clientWidth)); }, o = new ResizeObserver(put); o.observe(el); put(); return () => o.disconnect(); }, []);
  return [ref, w] as const;
}
/** Как копились траты с начала месяца: сплошная линия — этот месяц, пунктир — прошлый, солнце — сегодня */
export function Pace({ days, cur, was, limit, label, prevName, curName, quiet }: { days: number; cur: number[]; was: number[] | null; limit: number; quiet?: boolean; label: string; prevName: string; curName: string }) {
  const money = useMoney(), id = useId(), [ref, w] = useWidth(), [at, setAt] = useState<number | null>(null), h = 140, base = h - 22;
  const top = Math.max(1, ...cur, ...(was ?? [])), lim = limit && limit < top * 1.7 ? limit : 0, max = Math.max(top, lim) * 1.06;
  const x = (i: number) => 9 + (i / (days - 1)) * (w - 18), y = (v: number) => base - (v / max) * (base - 14);
  const line = (a: number[]) => a.slice(0, days).map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('');
  const move = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.min(days - 1, Math.max(0, Math.round(((e.clientX - r.left - 9) / (w - 18)) * (days - 1))))); };
  const last = Math.min(cur.length, days) - 1, d = line(cur);
  return (
    <>
      <div className="keyline"><span><i />{curName}</span>{was && <span><i className="w" />{prevName}</span>}{lim > 0 && <span><i className="l" />{t('Лимит')}</span>}</div>
      <div className={quiet ? 'pacebox quiet' : 'pacebox'} ref={ref} style={{ height: h }}><i className="limb" aria-hidden="true" />
        {w > 0 && <><svg className="pace" width={w} height={h} role="img" aria-label={label} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setAt(null)}>
          <defs>
            <linearGradient id={id + 'l'} gradientUnits="userSpaceOnUse" x1={9} x2={Math.max(40, x(last))} y1="0" y2="0"><stop className="s1" offset="0" /><stop className="s2" offset=".5" /><stop className="s3" offset="1" /></linearGradient>
            <linearGradient id={id + 'f'} x1="0" x2="0" y1="0" y2="1"><stop className="f1" offset="0" /><stop className="f2" offset=".9" /></linearGradient>
          </defs>
          {lim > 0 && <path className="lim" d={`M9 ${y(lim)}H${w - 9}`} />}
          {was && <path className="was" d={line(was)} />}
          <path className="fill" fill={`url(#${id}f)`} d={`${d}L${x(last)} ${base}L9 ${base}Z`} />
          <path className="cur" stroke={`url(#${id}l)`} d={last ? d : d + 'l.1 0'} pathLength={1} />
          {at !== null && <path className="cross" d={`M${x(at)} 4V${base}`} />}
          {at !== null && at < last && <circle className="now" cx={x(at)} cy={y(cur[at])} r={5} />}
          <text x={5} y={h - 4}>1</text><text x={x(14)} y={h - 4} textAnchor="middle">15</text><text x={w - 5} y={h - 4} textAnchor="end">{days}</text>
        </svg>
        <i className="sun" aria-hidden="true" style={{ offsetPath: `path('${last ? d : d + 'l.1 0'}')` }} /></>}
        {at !== null && <div className="tip" style={{ left: Math.min(w - 78, Math.max(78, x(at))) }}><b>{t('К {0} числу', at + 1)}</b>{at <= last && <div>{curName}: {money(cur[at])}</div>}{was && <div>{prevName}: {money(was[Math.min(at, was.length - 1)])}</div>}</div>}
      </div>
    </>
  );
}

/** Кольцо категорий: пять главных и остальные вместе. Нажатие показывает долю в середине */
export function Ring({ parts, total, label }: { parts: { id: string; name: string; v: number }[]; total: number; label: string }) {
  const money = useMoney(), [on, setOn] = useState(0), r = 80, len = 2 * Math.PI * r, gap = parts.length > 1 ? 5 : 0, one = parts[Math.min(on, parts.length - 1)];
  let from = 0;
  return (
    <div className="ringbox">
      <svg className="ring" viewBox="0 0 200 200" role="group" aria-label={label}>
        {parts.map((p, i) => {
          const share = p.v / total, long = Math.max(1.5, share * len - gap), start = from * len + gap / 2;
          from += share;
          return <circle key={p.id} className={p === one ? 'on' : ''} cx="100" cy="100" r={r} pathLength={len} strokeDasharray={`${long} ${len - long}`} strokeDashoffset={-start} style={{ '--c': p.id === 'rest' ? 'var(--rest)' : cat(p.id).color } as React.CSSProperties} role="button" tabIndex={0} aria-pressed={p === one}
            aria-label={`${p.name}: ${money(p.v)}, ${Math.round(share * 100)}%`} onClick={() => setOn(i)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOn(i); } }} />;
        })}
      </svg>
      <div className="ringin" aria-hidden="true"><span>{one.name}</span><b>{Math.round((one.v / total) * 100)}%</b><small>{money(one.v)}</small></div>
    </div>
  );
}
