'use client';
import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { moved } from './ui';

export const TABS = ['home', 'ops', 'add', 'stats', 'ai'];
/** Насколько глубоко страница: разделы меню, профиль, страницы из профиля, отдельная операция */
const level = (r: string) => TABS.includes(r) ? 0 : r === 'more' ? 1 : /^(edit-|report-|cash-|manual|receipt)/.test(r) ? 3 : 2;
/** На этих страницах сверху карточка с главным числом: при переходе одна превращается в другую */
const hero = (r: string) => /^(home|limits|plans|report-)/.test(r) && !!document.querySelector('.vt-hero');
const read = () => location.hash.slice(1) || 'home';

type Way = 'next' | 'prev' | 'fwd' | 'back';
const wayOf = (a: string, b: string, back: boolean): Way => {
  if (back) return 'back';
  const x = TABS.indexOf(a), y = TABS.indexOf(b);
  return x >= 0 && y >= 0 ? (y >= x ? 'next' : 'prev') : level(b) < level(a) ? 'back' : 'fwd';
};

/**
 * Адрес страницы и переход между страницами.
 * Соседние разделы меню сменяются лёгким сдвигом, вложенная страница въезжает справа и уезжает обратно, как в приложениях на телефоне.
 * Если браузер так не умеет или человек отключил анимацию, страница меняется сразу или простым появлением.
 */
export function useRoute() {
  const [route, set] = useState('home');
  useEffect(() => {
    const root = document.documentElement, kept = new Map<string, number>();
    let now = read(), y = 0, swipe = false, last: ViewTransition | null = null, timer = 0;
    history.scrollRestoration = 'manual';
    set(now);
    const scroll = () => { y = window.scrollY; };
    // Safari сам показывает возврат, когда страницу смахивают пальцем: вторая анимация не нужна
    const pop = (e: PopStateEvent) => { swipe = !!(e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition; };
    const change = () => {
      const was = now, to = read(), way = wayOf(was, to, moved());
      now = to; kept.set(was, y);
      if (was === to) return;
      // Возвращаемся туда, где остановились, а не к началу списка
      const swap = () => { flushSync(() => set(to)); window.scrollTo(0, way === 'back' ? kept.get(to) ?? 0 : 0); y = window.scrollY; };
      const still = swipe || document.hidden || matchMedia('(prefers-reduced-motion:reduce)').matches || !document.querySelector('.app:not(.solo)');
      swipe = false;
      if (still) return swap();
      root.dataset.nav = way;
      if (!document.startViewTransition) { root.dataset.plain = ''; swap(); clearTimeout(timer); timer = window.setTimeout(() => { delete root.dataset.nav; delete root.dataset.plain; }, 420); return; }
      const both = hero(was) && /^(home|limits|plans|report-)/.test(to);
      root.toggleAttribute('data-hero', both);
      const v = last = document.startViewTransition(swap);
      v.ready.catch(() => {});
      v.finished.catch(() => {}).finally(() => { if (last === v) { delete root.dataset.nav; root.removeAttribute('data-hero'); } });
    };
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('popstate', pop);
    window.addEventListener('hashchange', change);
    return () => { window.removeEventListener('scroll', scroll); window.removeEventListener('popstate', pop); window.removeEventListener('hashchange', change); clearTimeout(timer); };
  }, []);
  return route;
}
