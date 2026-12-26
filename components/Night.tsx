'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, useMoney } from './ui';
import { cat } from '../lib/categories';
import { addDays, dayMonth, daysBetween, daysIn, monthOf, monthShort, span } from '../lib/dates';
import { num } from '../lib/format';
import { show } from '../lib/report';
import { hills, sky, spark } from '../lib/sky';
import { t } from '../lib/i18n';
import type { Op } from '../lib/types';

/** Небо операций. Выбранное светится и складывается в созвездие, остальное гаснет. Нажатие называет звезду, движение вбок выбирает дни */
export function Night({ ops, lit, from, to, on, onDays, label }: { ops: Op[]; lit: Set<string>; from: string; to: string; on: boolean; onDays: (a: string, b: string) => void; label: string }) {
  const box = useRef<HTMLDivElement>(null), money = useMoney(), [w, setW] = useState(0), [star, setStar] = useState<string | null>(null), [drag, setDrag] = useState<[number, number] | null>(null), start = useRef<number | null>(null);
  useEffect(() => { const el = box.current!, o = new ResizeObserver(() => setW(el.clientWidth)); setW(el.clientWidth); o.observe(el); return () => o.disconnect(); }, []);
  const h = w > 700 ? 300 : 214, s = useMemo(() => (w ? sky(ops, from, to, w, h) : null), [ops, from, to, w, h]);
  useEffect(() => setStar(null), [from, to, on]);
  const line = useMemo(() => {
    if (!s || !on || lit.size < 2 || lit.size > 30) return '';
    return s.stars.filter(x => lit.has(x.id)).sort((a, b) => a.date.localeCompare(b.date) || a.x - b.x).map((p, i) => (i ? 'L' : 'M') + p.x + ' ' + p.y).join('');
  }, [s, lit, on]);
  const ticks = useMemo(() => {
    if (!s) return [];
    const month = monthOf(from) === monthOf(to), list: [number, string][] = [];
    if (month && s.days > 10) for (const d of [1, 5, 10, 15, 20, 25, daysIn(monthOf(from))]) { const i = daysBetween(from, `${monthOf(from)}-${String(d).padStart(2, '0')}`); if (i >= 0 && i < s.days) list.push([i, String(d)]); }
    else if (s.days <= 62) for (let i = 0; i < s.days; i += Math.max(1, Math.ceil(s.days / 6))) list.push([i, dayMonth(addDays(from, i)).replace(/(\S+ \S{3})\S*/, '$1')]);
    else { const gap = Math.max(1, Math.ceil(s.days / 30 / Math.max(4, w / 62))); let n = 0; for (let i = 0; i < s.days; i++) { const d = addDays(from, i); if (d.endsWith('-01') && n++ % gap === 0) list.push([i, monthShort(monthOf(d))]); } }
    return list;
  }, [s, from, to, w]);
  const x = (e: React.PointerEvent) => e.clientX - box.current!.getBoundingClientRect().left;
  const up = (e: React.PointerEvent) => {
    const a = start.current, b = x(e), y = e.clientY - box.current!.getBoundingClientRect().top;
    start.current = null; setDrag(null);
    if (a === null || !s) return;
    if (Math.abs(a - b) > 12) { const [i, j] = [s.at(Math.min(a, b)), s.at(Math.max(a, b))]; return onDays(addDays(from, i), addDays(from, j)); }
    // Попасть пальцем в точку трудно, поэтому берём ближайшую светящуюся
    const near = s.stars.filter(p => lit.has(p.id)).map(p => ({ p, d: Math.hypot(p.x - b, p.y - y) - p.r })).sort((m, n) => m.d - n.d)[0];
    setStar(near && near.d < 30 ? near.p.id : null);
  };
  const one = star ? s?.stars.find(p => p.id === star) : undefined, op = one && ops.find(o => o.id === star), many = lit.size > 120;
  return (
    <div className="night" ref={box}>
      <div className="nightpad" role="img" aria-label={label} onPointerDown={e => { start.current = x(e); e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={e => { if (start.current !== null && Math.abs(x(e) - start.current) > 12) setDrag([Math.min(x(e), start.current), Math.max(x(e), start.current)]); }} onPointerUp={up} onPointerCancel={() => { start.current = null; setDrag(null); }}>
        {s && <svg width={w} height={h + 30} viewBox={`0 0 ${w} ${h + 30}`} aria-hidden="true">
          <defs><linearGradient id="hill" x1="0" x2="0" y1={h - 40} y2={h + 26} gradientUnits="userSpaceOnUse"><stop /><stop offset=".8" /><stop offset="1" /></linearGradient></defs>
          <g className="hills"><path d={hills(w, h - 12, 36, 3)} /><path d={hills(w, h - 2, 26, 11)} /></g>
          {s.marks.map(m => <g key={m.v} className="mark"><path d={`M0 ${m.y}H${w}`} /><text x={w - 10} y={m.y - 5}>{m.v >= 1e6 ? t('{0} млн', num(m.v / 1e6)) : t('{0} тыс.', num(m.v / 1000))}</text></g>)}
          {drag && <rect className="band" x={drag[0]} y="0" width={drag[1] - drag[0]} height={h} rx="10" />}
          {line && <path key={line} className="tie" d={line} pathLength="1" />}
          <g key={from + to}>{s.stars.map((p, i) => {
            const c = `color-mix(in oklab,${cat(p.cat).color} 46%,#fff)`, ok = lit.has(p.id);
            return <g key={p.id} className={'star' + (ok ? '' : ' out') + (i < 6 ? ' wink' : '')} style={{ '--k': i % 24, color: c } as React.CSSProperties}>
              {ok && p.r > (many ? 5 : 2.8) && [3.1, 2.2, 1.5].map(k => <circle key={k} cx={p.x} cy={p.y} r={p.r * k} fill="currentColor" opacity=".09" />)}
              {p.r > 3.6 ? <path d={spark(p.x, p.y, p.r * 1.75)} fill="currentColor" /> : <circle cx={p.x} cy={p.y} r={p.r} fill="currentColor" />}</g>;
          })}</g>
          {one && <circle className="aim" cx={one.x} cy={one.y} r={one.r * 1.7 + 7} />}
          <g className="days">{ticks.map(([i, n]) => <text key={i} x={Math.min(w - 16, Math.max(16, s.pos(i)))} y={h + 20}>{n}</text>)}</g>
        </svg>}
        {drag && s && <span className="dragtip" style={{ left: Math.min(w - 90, Math.max(90, (drag[0] + drag[1]) / 2)) }}>{span(addDays(from, s.at(drag[0])), addDays(from, s.at(drag[1])))}</span>}
      </div>
      {one && op && <a className="startip" href={'#edit-' + op.id} style={{ left: Math.min(w - 122, Math.max(122, one.x)), ...(one.y > h / 2 ? { bottom: h + 30 - one.y + one.r * 2 + 12 } : { top: one.y + one.r * 2 + 12 }) }}><span className="grow"><b>{show(op.title)}</b><small>{dayMonth(op.date)}, {op.kind === 'in' ? '+' : '−'}{money(op.amount)}</small></span><Icon n="right" s={14} /></a>}
    </div>
  );
}
