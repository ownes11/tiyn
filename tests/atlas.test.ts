import test from 'node:test';
import assert from 'node:assert/strict';
import { arm, flow } from '../lib/flow.ts';
import { buckets, faces, layout } from '../lib/range.ts';
import { op } from './helpers.ts';

const keys = Array.from({ length: 30 }, (_, i) => ({ key: `2026-11-${String(i + 1).padStart(2, '0')}`, label: String(i + 1), name: '' }));
const ops = [op('2026-11-03', 10000, { cat: 'food' }), op('2026-11-03', 2500, { cat: 'rest' }), op('2026-11-20', 40000, { cat: 'home' }), op('2026-11-21', 900, { cat: 'cafe' }), op('2026-11-05', 99999, { kind: 'in', cat: 'salary' })];
test('вершина стоит над своим днём, а её высота растёт вместе с суммой', () => {
  const b = buckets(ops, keys); assert.deepEqual([b[2].total, b[4].total], [12500, 0]);
  const l = layout(b, 390, 290), home = l.ridges[0]; assert.equal(home.id, 'home');
  const p = home.peaks[0]; assert.equal(p.x, l.xs[19]); assert.ok(Math.abs(home.base - p.h - l.crest[19]) < 0.2, 'неровности не меняют высоту вершины');
  const at = (id: string, i: number) => l.ridges.find(r => r.id === id)!.at[i];
  assert.ok(at('home', 19) > at('food', 2) && at('food', 2) > at('rest', 2) && at('rest', 2) > at('cafe', 20) && at('home', 0) === 0);
  assert.ok(!/NaN|undefined/.test(l.ridges.map(r => r.body).join('') + Object.values(faces(p, home.base)).join('')));
});
test('лишние категории собраны в одну гряду и не путаются с ресторанами', () => {
  const cats = ['food', 'rest', 'home', 'cafe', 'shop', 'fun', 'subs', 'gift'], l = layout(buckets(cats.map((c, i) => op('2026-11-10', 9000 - i * 1000, { id: c, cat: c })), keys), 390, 290);
  assert.deepEqual(l.ridges.map(r => r.id), ['food', 'rest', 'home', 'cafe', 'shop', 'others']);
});
test('панорама не ломается на пустых днях и одном отрезке', () => { assert.equal(layout(buckets([], keys), 390, 290).ridges.length, 0); assert.equal(layout(buckets(ops, keys.slice(2, 3)), 390, 290).xs[0], 195); });
test('толщина рукавов складывается ровно в поток', () => {
  const f = flow([['food', 60000], ['cafe', 20000], ['fun', 100]], 100000), sum = (g: (a: (typeof f.arms)[0]) => number) => f.arms.reduce((s, a) => s + g(a), 0);
  assert.equal(f.arms.at(-1)!.id, 'left'); assert.equal(f.arms.at(-1)!.v, 19900); assert.ok(Math.abs(sum(a => a.size) - f.source) < 1e-6); assert.equal(sum(a => a.v), 100000); assert.equal(f.earned, 1);
  assert.ok(f.arms.every(a => a.row >= a.size && !/NaN/.test(arm(a, 100))));
  const over = flow([['food', 100]], 40); assert.deepEqual([over.arms.length, over.earned], [1, 0.4]);
});
