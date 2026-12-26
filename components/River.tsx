'use client';
import { useId, useMemo } from 'react';
import { CatIcon, Icon, useMoney } from './ui';
import { arm, flow } from '../lib/flow';
import { cat } from '../lib/categories';
import { t } from '../lib/i18n';

const SKY = '#3E8BFF';
/** Поток от дохода к категориям. Вместо кольца и отдельной карточки доходов и расходов */
export function River({ cats, income, total, onPick, rest }: { cats: [string, number][]; income: number; total: number; onPick: (c: string) => void; rest: number }) {
  const money = useMoney(), id = useId().replace(/[^\w]/g, ''), f = useMemo(() => flow(cats, income), [cats, income]);
  const color = (c: string) => (c === 'left' ? SKY : c === 'others' ? '#8089AB' : cat(c).color), pct = (v: number) => { const x = (v / total) * 100; return x > 0 && x < 1 ? '<1%' : Math.round(x) + '%'; };
  return (
    <div className="river" style={{ height: f.height }}>
      <svg viewBox={`0 0 100 ${f.height}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>{f.arms.map(a => <linearGradient key={a.id} id={id + a.id} x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor="var(--spring)" /><stop offset=".3" stopColor={`color-mix(in oklab,${color(a.id)} 45%,var(--spring))`} /><stop offset="1" stopColor={color(a.id)} /></linearGradient>)}</defs>
        {f.arms.map((a, i) => <path key={a.id} className="arm" style={{ '--k': i } as React.CSSProperties} d={arm(a, 100)} fill={`url(#${id}${a.id})`} />)}
      </svg>
      <i className="well" style={{ top: f.start, height: f.source }} aria-hidden="true">{income > 0 && f.earned < 1 && <b style={{ height: (1 - f.earned) * 100 + '%' }} />}</i>
      <ul>{f.arms.map((a, i) => {
        const name = a.id === 'left' ? t('Осталось') : a.id === 'others' ? t('Ещё категорий: {0}', rest) : t(cat(a.id).name);
        const plain = a.id === 'left' || a.id === 'others';
        // Рукав впадает в значок: у крупных сумм значок вырастает до ширины рукава
        const inner = <><span className="mouth" style={{ height: Math.max(38, a.size) }}>{plain ? <span className="tilei" style={{ '--c': color(a.id) } as React.CSSProperties}><Icon n={a.id === 'left' ? 'save' : 'more'} s={21} /></span> : <CatIcon id={a.id} s={38} />}</span>
          <span className="grow"><b>{name}</b><span><em>{money(a.v)}</em>{a.id !== 'left' && <small>{pct(a.v)}</small>}</span></span></>;
        return <li key={a.id} style={{ top: a.top, height: a.row, '--k': i } as React.CSSProperties}>{a.id === 'left' ? <div>{inner}</div> : <button onClick={() => onPick(a.id)}>{inner}</button>}</li>;
      })}</ul>
    </div>
  );
}
