'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { faces, layout, type Bucket } from '../lib/range';

/** Число, которое плавно догоняет цель: солнце переезжает к выбранному дню */
function useGlide(to: number): number {
  const [v, set] = useState(to), cur = useRef(to);
  useEffect(() => {
    const a = cur.current, start = performance.now();
    if (Math.abs(a - to) < 0.5 || matchMedia('(prefers-reduced-motion:reduce)').matches) { cur.current = to; set(to); return; }
    let id = requestAnimationFrame(function step(now) {
      const p = Math.min(1, Math.max(0, (now - start) / 620)), x = p === 1 ? to : a + (to - a) * (1 - (1 - p) ** 3);
      cur.current = x; set(x);
      if (p < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [to]);
  return v;
}

/** Горная панорама. Солнце встаёт над выбранным днём, его можно вести пальцем или стрелками */
export function Range({ data, at, onPick, label, value, ticks }: { data: Bucket[]; at: number; onPick: (i: number) => void; label: string; value: string; ticks: number[] }) {
  const box = useRef<HTMLDivElement>(null), id = useId().replace(/[^\w]/g, ''), [w, setW] = useState(0), held = useRef<number | null>(null);
  useEffect(() => { const el = box.current!, o = new ResizeObserver(() => setW(el.clientWidth)); setW(el.clientWidth); o.observe(el); return () => o.disconnect(); }, []);
  const wide = w > 700, h = wide ? 380 : 290;
  const land = useMemo(() => (w ? layout(data, w, h) : null), [data, w, h]);
  const cut = useMemo(() => land?.ridges.map(r => r.peaks.map(p => ({ p, ...faces(p, r.base) }))) ?? [], [land]);
  const sx = useGlide(land?.xs[at] ?? 0), sy = useGlide((land?.crest[at] ?? h) + 3);
  const pick = (x: number) => { if (!land) return; const r = box.current!.getBoundingClientRect(); let b = 0; land.xs.forEach((v, i) => { if (Math.abs(v - x + r.left) < Math.abs(land.xs[b] - x + r.left)) b = i; }); if (b !== at) onPick(b); };
  const keys = (e: React.KeyboardEvent) => { const n = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: data.length - 1 }[e.key]; if (n === undefined) return; e.preventDefault(); onPick(Math.min(data.length - 1, Math.max(0, n))); };
  const rows = land?.ridges.length ?? 1;
  return (
    <div ref={box} className="range" role="slider" tabIndex={0} aria-label={label} aria-valuemin={1} aria-valuemax={data.length} aria-valuenow={at + 1} aria-valuetext={value} onKeyDown={keys}
      onPointerDown={e => { held.current = at; e.currentTarget.setPointerCapture(e.pointerId); pick(e.clientX); }} onPointerMove={e => { if (held.current !== null) pick(e.clientX); }} onPointerUp={() => { held.current = null; }} onPointerCancel={() => { if (held.current !== null) onPick(held.current); held.current = null; }}>
      {land && <svg width={w} height={h + 34} viewBox={`0 0 ${w} ${h + 34}`} aria-hidden="true">
        <defs>
          <radialGradient id={id + 's'}><stop offset="0" stopColor="#FFF3D0" stopOpacity=".95" /><stop offset=".16" stopColor="#FFD27A" stopOpacity=".7" /><stop offset=".45" stopColor="#FF9E6B" stopOpacity=".26" /><stop offset="1" stopColor="#FF9E6B" stopOpacity="0" /></radialGradient>
          <linearGradient id={id + 'c'} gradientUnits="userSpaceOnUse" x1={sx - 150} x2={sx + 150} y1="0" y2="0"><stop offset="0" stopColor="#DCE6FF" stopOpacity=".3" /><stop offset=".5" stopColor="#FFE9BE" /><stop offset="1" stopColor="#DCE6FF" stopOpacity=".3" /></linearGradient>
          <linearGradient id={id + 'f'} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--mist)" stopOpacity="0" /><stop offset=".5" stopColor="var(--mist)" stopOpacity=".62" /><stop offset=".94" stopColor="var(--mist)" /></linearGradient>
          {/* Тени и блики тают к подножию, иначе у гор виден обрез */}
          {[['d', '#060B2E'], ['g', '#FFC98A']].map(([k, c]) => land.ridges.map((r, i) => <linearGradient key={k + i} id={id + k + i} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={r.base - h * 0.3} y2={r.base - 2}><stop offset="0" stopColor={c} /><stop offset="1" stopColor={c} stopOpacity="0" /></linearGradient>))}
          {land.ridges.map((r, i) => { const k = rows > 1 ? i / (rows - 1) : 0.4; return <linearGradient key={i} id={id + 'r' + i} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={r.base - h * 0.59} y2={r.base + 26}><stop offset="0" stopColor={`color-mix(in oklab,var(--far),var(--near) ${k * 100}%)`} /><stop offset=".62" stopColor={`color-mix(in oklab,var(--far),var(--near) ${k * 100}%)`} /><stop offset="1" stopColor={`color-mix(in oklab,var(--far2),var(--near2) ${k * 100}%)`} /></linearGradient>; })}
          {land.ridges.map((r, i) => <clipPath key={i} id={id + 'k' + i}><path d={r.body} /></clipPath>)}
        </defs>
        <circle cx={sx} cy={sy} r={wide ? 230 : 145} fill={`url(#${id}s)`} />
        <circle cx={sx} cy={sy} r={wide ? 25 : 19} fill="#FFF6DC" />
        {land.ridges.map((r, i) => <g key={i} className="ridge" style={{ '--k': i } as React.CSSProperties}>
          <path d={r.body} fill={`url(#${id}r${i})`} />
          <g clipPath={`url(#${id}k${i})`}>{cut[i].map(({ p, left, right, snow }) => {
            // Склон, обращённый к солнцу, теплее и светлее, обратный уходит в тень
            const s = Math.max(-1, Math.min(1, (p.x - sx) / 90)), near = Math.exp(-Math.abs(p.x - sx) / 130);
            return <g key={p.i}>{p.snow && <path d={snow} fill="#F4F7FF" opacity={0.9 - 0.25 * (i / rows)} />}<path d={right} fill={`url(#${id}d${i})`} opacity={0.25 + 0.17 * s} /><path d={left} fill={`url(#${id}d${i})`} opacity={0.1 - 0.1 * s} /><path d={s > 0 ? left : right} fill={`url(#${id}g${i})`} opacity={Math.abs(s) * near * 0.34} /></g>;
          })}</g>
          <path d={r.line} fill="none" stroke={`url(#${id}c)`} strokeWidth={i ? 1 : 1.3} strokeLinejoin="round" opacity={0.85 - i * 0.1} />
        </g>)}
        <rect x="0" y={h - 104} width={w} height="106" fill={`url(#${id}f)`} />
        <circle cx={sx} cy={sy} r={wide ? 150 : 95} fill={`url(#${id}s)`} className="bloom" />
        <g className="days">{ticks.filter(i => Math.abs(i - at) * ((w - 44) / Math.max(1, data.length - 1)) > (data[i].label.length > 2 ? 35 : 24)).map(i => <text key={i} x={land.xs[i]} y={h + 21}>{data[i].label}</text>)}
          <rect x={Math.min(w - 40, Math.max(4, sx - 18))} y={h + 3} width="36" height="26" rx="13" /><text className="on" x={Math.min(w - 22, Math.max(22, sx))} y={h + 21}>{data[at]?.label}</text></g>
      </svg>}
    </div>
  );
}
