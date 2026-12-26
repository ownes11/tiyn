'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useData, useStore } from '../store';
import { back, Blank, go, Head, Icon, Stars, useMask } from '../ui';
import { CATS, UI } from '../icons';
import { cat } from '../../lib/categories';
import { monthLabel } from '../../lib/dates';
import { recap, type Badge, type Recap } from '../../lib/recap';
import { saveFile } from '../../lib/platform';
import { t } from '../../lib/i18n';

const GOLD = '#E08A00', SKY = '#2C74E8';
const colorOf = (id?: string, fallback = GOLD) => (id && id !== 'other' ? cat(id).color : fallback);
/** Планета со значком: цвет берёт у категории */
function Orb({ id, pic, icon = 'magic', color, s }: { id?: string; pic?: string; icon?: string; color?: string; s: number }) {
  return <span className="globe" style={{ '--c': color ?? colorOf(id) } as React.CSSProperties} aria-hidden="true">{id && id !== 'other' ? <svg width={s} height={s} viewBox="0 0 256 256" fill="currentColor"><path d={CATS[pic ?? cat(id).id]} /></svg> : <Icon n={icon} s={s} />}</span>;
}

/** Карточка на главной: звание месяца */
export function RecapCard({ r }: { r: Recap }) {
  const mask = useMask(), b = r.badge;
  return (
    <a className="recapcard" href={'#recap-' + r.month} style={{ '--c': colorOf(b.cat) } as React.CSSProperties}><Stars /><Orb id={b.cat} pic={b.pic} s={36} />
      <span className="grow"><small>{r.open ? t('Ваше звание на сегодня') : t('Ваше звание')}</small><b>{b.name}</b><small>{mask(b.fact)}</small><span className="see">{t('Смотреть итоги месяца')}<Icon n="right" s={14} /></span></span></a>
  );
}

export function RecapScreen({ month }: { month: string }) {
  const { now, say } = useStore(), { ops } = useData(), mask = useMask();
  const r = useMemo(() => recap(ops, month, now), [ops, month, now]);
  const [i, setI] = useState(0), [busy, setBusy] = useState(false), title = useRef<HTMLElement>(null), n = r?.slides.length ?? 0;
  const step = (d: number) => setI(x => Math.min(n - 1, Math.max(0, x + d)));
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'Escape') back('home'); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });
  if (!r) return <div className="page"><Head title={t('Итоги месяца')} to="home" /><Blank icon="bars" title={t('Итогов пока нет')} text={t('Они появятся, когда за этот месяц будут траты.')}><button className="btn" onClick={() => go('upload')}>{t('Загрузить выписки')}</button></Blank></div>;
  const s = r.slides[i], last = i === n - 1, color = s.id === 'day' ? SKY : colorOf(s.cat);
  const share = async () => {
    setBusy(true);
    try {
      const png = await poster(r.badge, monthLabel(month), getComputedStyle(title.current!).fontFamily), name = `tiyn-${month}.png`, file = new File([png], name, { type: 'image/png' });
      // На телефоне открываем «Поделиться», на компьютере скачиваем картинку
      if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else say(t((await saveFile(name, png, 'image/png')) ? 'Картинка сохранена' : 'Сохранить картинку здесь не получилось'));
    } catch (e) { if ((e as Error).name !== 'AbortError') say(t('Сохранить картинку здесь не получилось')); }
    setBusy(false);
  };
  return (
    <div className="page tale">
      <section className="story" style={{ '--c': color } as React.CSSProperties} aria-label={t('Итоги месяца')}><Stars />
        <div className="segs" aria-hidden="true">{r.slides.map((x, k) => <i key={x.id} className={k <= i ? 'on' : ''} />)}</div>
        <header className="row"><b>{t('Итоги: {0}', monthLabel(month))}</b><button className="ico" onClick={() => back('home')} aria-label={t('Закрыть')}><Icon n="x" s={18} /></button></header>
        <div className="slide" key={s.id} aria-live="polite" onClick={e => { const b = e.currentTarget.getBoundingClientRect(); step(e.clientX - b.left < b.width / 3 ? -1 : 1); }}>
          <Orb id={s.cat} pic={s.id === 'badge' ? r.badge.pic : undefined} color={color} icon={s.id === 'total' ? 'wallet' : s.id === 'day' ? 'cal' : 'magic'} s={84} />
          <small>{s.kicker}</small><strong ref={title}>{mask(s.big)}</strong>{s.lines.filter(Boolean).map(x => <span className="l" key={x}>{mask(x)}</span>)}
          {last && r.open && <small>{t('Месяц ещё идёт, звание может измениться.')}</small>}
        </div>
        <footer>
          {last && <button className="btn gold" disabled={busy} onClick={share}><Icon n="out" s={20} />{t('Поделиться званием')}</button>}
          <div className="two"><button className="btn plain" disabled={!i} onClick={() => step(-1)}>{t('Назад')}</button>
            {last ? <button className="btn plain" onClick={() => setI(0)}>{t('Сначала')}</button> : <button className="btn plain" onClick={() => step(1)}>{t('Дальше')}</button>}</div>
        </footer>
      </section>
    </div>
  );
}

/** Картинка 1080×1920 для истории. Сумм и названий мест на ней нет: их увидели бы все */
async function poster(b: Badge, month: string, disp: string): Promise<Blob> {
  const c = document.createElement('canvas'), W = (c.width = 1080), H = (c.height = 1920), g = c.getContext('2d')!, color = colorOf(b.cat), text = getComputedStyle(document.body).fontFamily;
  // Без интернета шрифт может не загрузиться, тогда рисуем тем, что есть
  await Promise.allSettled([document.fonts.load(`600 90px ${disp}`, b.name), document.fonts.load(`500 44px ${text}`, b.line)]);
  const fill = (stops: [number, string][], grad: CanvasGradient) => { for (const [k, v] of stops) grad.addColorStop(k, v); g.fillStyle = grad; };
  fill([[0, '#0B1240'], [0.6, '#121E68'], [1, '#0B1240']], g.createLinearGradient(0, 0, 0, H)); g.fillRect(0, 0, W, H);
  fill([[0, color + 'AA'], [1, color + '00']], g.createRadialGradient(W / 2, 680, 60, W / 2, 680, 820)); g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff';
  for (let i = 1; i < 90; i++) { const r = (k: number) => { const v = Math.sin(i * k) * 43758.5453; return v - Math.floor(v); }; g.globalAlpha = 0.25 + r(3.7) * 0.6; g.beginPath(); g.arc(r(12.9898) * W, r(78.233) * H, 1 + r(9.1) * 2.6, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  // Планета, орбита и солнце
  fill([[0, color], [0.55, color], [1, '#0B1240']], g.createRadialGradient(W / 2 - 110, 560, 10, W / 2, 680, 330)); g.beginPath(); g.arc(W / 2, 680, 260, 0, 7); g.fill();
  fill([[0, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']], g.createRadialGradient(W / 2 - 100, 560, 0, W / 2 - 100, 560, 240)); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 3; g.setLineDash([10, 14]); g.beginPath(); g.arc(W / 2, 680, 330, 0, 7); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#FFC955'; g.beginPath(); g.arc(W / 2 + 233, 447, 34, 0, 7); g.fill();
  g.save(); g.translate(W / 2 - 120, 560); g.scale(240 / 256, 240 / 256); g.fillStyle = '#fff'; g.fill(new Path2D(b.cat === 'other' ? UI.magic.split('|').at(-1)! : CATS[b.pic ?? cat(b.cat).id])); g.restore();
  g.textAlign = 'center';
  const write = (s: string, y: number, font: (size: number) => string, size: number, line: number, ink: string) => {
    g.fillStyle = ink;
    // Самое длинное слово должно помещаться в строку
    for (g.font = font(size); size > 40 && s.split(' ').some(w => g.measureText(w).width > W - 140); g.font = font(size)) size -= 4;
    let row = '';
    for (const w of [...s.split(' '), '']) { const next = row ? row + ' ' + w : w; if (w && g.measureText(next).width <= W - 140) { row = next; continue; } g.fillText(row, W / 2, y); y += line; row = w; }
    return y;
  };
  const f = (k: number) => (n: number) => `${k} ${n}px ${text}`;
  write(month, 170, f(500), 44, 60, '#DCE4FF');
  let y = write(t('Моё звание месяца'), 1160, f(500), 48, 60, '#DCE4FF');
  y = write(b.name, y + 60, n => `600 ${n}px ${disp}`, 96, 112, '#FFFFFF');
  write(b.line, y + 10, f(500), 46, 64, '#DCE4FF');
  g.font = `600 56px ${disp}`; g.fillStyle = '#FFC955'; g.fillText('Tiyn', W / 2, 1800);
  return new Promise((ok, no) => c.toBlob(x => (x ? ok(x) : no(new Error('png'))), 'image/png'));
}
