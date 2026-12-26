import test from 'node:test';
import assert from 'node:assert/strict';
import { recap } from '../lib/recap.ts';
import { demoOps } from '../lib/demo.ts';
import { sum, counted, inMonth } from '../lib/stats.ts';
import { op } from './helpers.ts';

const d = (n: number) => `2026-11-${String(n).padStart(2, '0')}`, many = (n: number, amount: number, title: string, cat: string) => Array.from({ length: n }, (_, i) => op(d(i + 1), amount, { title, cat, id: title + i }));
const base = [...many(6, 8000, 'Magnum', 'food'), ...many(4, 2000, 'Яндекс Go', 'transport')];
const name = (ops: ReturnType<typeof many>, now = '2026-12-05') => recap(ops, '2026-11', now)!.badge.name;

test('звание зависит от того, что в тратах заметнее обычного', () => {
  assert.equal(name([...base, ...many(9, 1300, 'Coffee Boom', 'cafe')]), 'Кофеман');
  assert.equal(name([...base, ...many(6, 9000, 'Navat', 'cafe')]), 'Гурман');
  assert.equal(name([...base, op(d(3), 60000, { title: 'Перевод: Мама', cat: 'family' })]), 'Опора семьи');
  assert.equal(name([...base, ...many(3, 20000, 'Коворкинг', 'work')]), 'Трудоголик');
  assert.equal(name(many(6, 9000, 'Magnum', 'food')), 'Шеф домашней кухни');
  assert.equal(name(many(6, 9000, 'Неизвестное ИП', 'other')), 'Золотая середина');
  assert.equal(name(many(2, 9000, 'Magnum', 'food')), 'Тихий месяц');
});
test('экономию засчитываем только в законченном месяце', () => {
  const ops = [...many(6, 2000, 'Magnum', 'food'), ...many(5, 2000, 'ИП', 'other'), op(d(1), 300000, { kind: 'in', title: 'Зарплата', cat: 'salary' })];
  assert.equal(name(ops), 'Мастер экономии');
  assert.notEqual(name(ops, '2026-11-15'), 'Мастер экономии');
  assert.equal(recap(ops, '2026-11', '2026-11-15')!.open, true);
});
test('слайды показывают те же суммы, что и остальное приложение', () => {
  const r = recap(base, '2026-11', '2026-12-05')!, big = Object.fromEntries(r.slides.map(s => [s.id, s.big])), flat = (s: string) => s.replace(/\u00a0/g, ' ');
  assert.equal(flat(big.total), '56 000 ₸'); assert.equal(big.top, 'Продукты'); assert.equal(big.place, 'Magnum'); assert.equal(big.day, '1 ноября');
  assert.equal(r.slides.at(-1)!.id, 'badge');
  assert.equal(recap([], '2026-11', '2026-12-05'), null);
  for (const now of ['2026-12-26', '2027-01-01', '2028-02-29']) {
    const ops = demoOps(now), m = now.slice(0, 7), x = recap(ops, m, now);
    assert.equal(!!x, sum(inMonth(counted(ops), m)) > 0);
    assert.doesNotMatch(JSON.stringify(x), /NaN|undefined|Infinity/);
  }
});
