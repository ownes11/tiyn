/**
 * Тема выбирается до первой отрисовки, чтобы экран не мигал. Порядок: выбор человека, затем тема окна, в котором открыта страница, затем система.
 * Скрипт вставляется в head и на сайте, и в странице для показа.
 */
export const THEME_SCRIPT = `(()=>{const r=document.documentElement,q=matchMedia('(prefers-color-scheme: dark)'),f=()=>{let t=window.tiynTheme;if(!t)try{t=localStorage.getItem('tiyn:theme')}catch{}const v=r.dataset.theme,d=t==='light'||t==='dark'?t==='dark':v?v==='dark':q.matches;r.dataset.look=d?'dark':'light';const m=document.querySelector('meta[name=theme-color]');if(m)m.content=d?'#0D1650':'#0B1240'};f();q.addEventListener('change',f);new MutationObserver(f).observe(r,{attributeFilter:['data-theme']});addEventListener('tiyn-theme',f);addEventListener('DOMContentLoaded',f)})()`;
export function applyTheme(t: string) {
  (window as unknown as { tiynTheme: string }).tiynTheme = t;
  dispatchEvent(new Event('tiyn-theme'));
}
