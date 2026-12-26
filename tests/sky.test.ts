import test from 'node:test';
import assert from 'node:assert/strict';
import { hills, sky, spark } from '../lib/sky.ts';
import { lenses } from '../lib/lens.ts';
import type { Op } from '../lib/types.ts';

let n = 0;
const op = (date: string, title: string, amount: number, cat = 'food', kind: 'in' | 'out' = 'out'): Op => ({ id: 'o' + ++n, createdAt: n, date, title, amount, cat, kind, source: 'kaspi', note: '' }) as Op;

test('небо: каждая операция стоит в своём дне, дорогая выше и крупнее дешёвой', () => {
  const ops = [op('2026-12-01', 'A', 500), op('2026-12-10', 'B', 5000), op('2026-12-31', 'C', 300000)], s = sky(ops, '2026-12-01', '2026-12-31', 390, 214);
  const of = (id: string) => s.stars.find(x => x.id === id)!;
  assert.equal(s.stars.length, 3);
  for (const [i, d] of [[0, 0], [1, 9], [2, 30]]) assert.equal(s.at(of(ops[i].id).x), d);
  assert.ok(of(ops[2].id).y < of(ops[1].id).y && of(ops[1].id).y < of(ops[0].id).y);
  assert.ok(of(ops[2].id).r > of(ops[0].id).r);
  for (const x of s.stars) assert.ok(x.y > 10 && x.y < 214 && x.x > 0 && x.x < 390);
});

test('небо: пусто, один день и тысячи операций рисуются без сбоев', () => {
  assert.equal(sky([], '2026-12-01', '2026-12-31', 390, 214).stars.length, 0);
  assert.ok(Number.isFinite(sky([op('2026-12-01', 'A', 1)], '2026-12-01', '2026-12-01', 390, 214).stars[0].y));
  const many = Array.from({ length: 2000 }, (_, i) => op('2026-12-05', 'A', i + 1)), s = sky(many, '2026-12-01', '2026-12-31', 390, 214);
  assert.equal(s.stars.length, 900);
  assert.ok(s.stars.some(x => x.id === many[1999].id));
  assert.ok(!/NaN/.test(spark(1, 2, 3) + hills(390, 200, 30, 1)));
});

test('подборки: крупные, мелочи, частые, новые места и доходы', () => {
  const old = ['Aa', 'Bb', 'Cc', 'Dd', 'Ee'].map(x => op('2026-11-05', x + ' shop', 1000));
  const now = [op('2026-12-01', 'Aa shop', 900), op('2026-12-02', 'Aa shop', 900), op('2026-12-03', 'Aa shop', 900), op('2026-12-04', 'Zz new', 50000), op('2026-12-05', 'Bb shop', 3000), op('2026-12-06', 'Работа', 90000, 'salary', 'in')];
  const l = lenses(now, [...old, ...now], {}), of = (id: string) => l.find(x => x.id === id);
  assert.deepEqual([...of('big')!.ids], [now[3].id]);
  assert.deepEqual([of('small')!.count, of('small')!.total], [3, 2700]);
  assert.equal(of('often')!.count, 3);
  assert.deepEqual([...of('fresh')!.ids], [now[3].id]);
  assert.equal(of('in')!.total, 90000);
  // Без прошлого «впервые» было бы всё подряд, а пустые подборки не показываем
  assert.equal(lenses(now, now, {}).some(x => x.id === 'fresh'), false);
  assert.deepEqual(lenses([], [], {}), []);
});
