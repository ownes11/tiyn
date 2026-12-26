/*
 * Поток денег: слева всё, что пришло, справа куда ушло. Толщина каждого рукава равна доле суммы.
 */
export interface Arm { id: string; v: number; /** Верх и толщина у истока */ from: number; size: number; /** Верх строки и её высота справа */ top: number; row: number }
export interface Flow { arms: Arm[]; height: number; start: number; source: number; /** Какая часть истока пришла доходом */ earned: number }

export function flow(cats: [string, number][], income: number, o: { min?: number; full?: number } = {}): Flow {
  const { min = 60, full = 300 } = o, spent = cats.reduce((s, c) => s + c[1], 0), left = Math.max(0, income - spent), total = spent + left;
  const list: [string, number][] = left > 0 ? [...cats, ['left', left]] : cats;
  let top = 0, from = 0;
  const arms = list.map(([id, v]): Arm => { const size = (v / total) * full, row = Math.max(min, size + 14), a = { id, v, from, size, top, row }; top += row; from += size; return a; });
  const start = Math.max(0, (top - full) / 2);
  return { arms: arms.map(a => ({ ...a, from: a.from + start })), height: Math.max(top, full), start, source: full, earned: Math.min(1, income / total) };
}
/** Рукав шириной w: у истока и у строки идёт горизонтально. Самые тонкие остаются видимыми */
export function arm(a: Arm, w: number): string {
  const s = Math.max(2, a.size), y1 = a.from, y2 = a.top + (a.row - s) / 2, m = w * 0.52, f = (n: number) => Math.round(n * 10) / 10;
  return `M0 ${f(y1)}C${m} ${f(y1)} ${f(w - m)} ${f(y2)} ${w} ${f(y2)}V${f(y2 + s)}C${f(w - m)} ${f(y2 + s)} ${m} ${f(y1 + s)} 0 ${f(y1 + s)}Z`;
}
