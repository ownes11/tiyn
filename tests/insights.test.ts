import test from 'node:test';
import assert from 'node:assert/strict';
import { guess } from '../lib/categories.ts';
import { lastMonth, pace, suggestLimits, tips, unusual, usual } from '../lib/insights.ts';
import { clarity, pending } from '../lib/review.ts';
import { op } from './helpers.ts';
import type { Op } from '../lib/types.ts';

const day = (m: string, d: number) => `${m}-${String(d).padStart(2, '0')}`;
/** Три ровных месяца: еда раз в два дня, кафе раз в три дня */
const steady = (): Op[] => ['2026-08', '2026-09', '2026-10'].flatMap(m => [...Array(28)].flatMap((_, i) => [
  ...(i % 2 ? [] : [op(day(m, i + 1), 5000 + (i % 5) * 100, { id: `${m}f${i}`, title: 'Magnum', source: 'kaspi', stmt: 's' })]),
  ...(i % 3 ? [] : [op(day(m, i + 1), 2000 + (i % 4) * 100, { id: `${m}c${i}`, title: `Кафе ${i % 7}`, cat: 'cafe', source: 'kaspi', stmt: 's' })]),
]));

test('ИП и ТОО: категория берётся из слов в названии, а имя человека ничего не значит', () => {
  for (const [name, c] of [['ИП Tandyr Nan', 'cafe'], ['IP DARIHANA PLUS', 'health'], ['ТОО "Стройдвор"', 'home'], ['ИП Zhanamarket', 'food'], ['TOO SHASHTARAZ', 'beauty'], ['ИП Гүлдер әлемі', 'gift'], ['ТОО «Скиф Трейд»', 'food'], ['TOO FOOD SOLUTIONS KZ', 'cafe'], ['ИП Автомойка 24', 'transport']])
    assert.equal(guess(name).cat, c, name);
  for (const name of ['ИП Сериков', 'ИП Ахметова А.К.', 'IP ALIYEV', 'ТОО Нур-Сервис', 'ИП Баржан', 'ИП Нанаев', 'ИП Чайников', 'ИП Газизов', 'ИП Тойшыбеков']) assert.equal(guess(name).known, false, name);
});
test('нетипичные траты: сравнение только со своей историей', () => {
  const base = steady(), nov = [...Array(12)].map((_, i) => op(day('2026-11', i * 2 + 1), 5200, { id: 'n' + i, title: 'Magnum', source: 'kaspi', stmt: 's' }));
  assert.deepEqual(unusual([...base, ...nov], '2026-11', '2026-12-05'), []);
  const big = op('2026-11-20', 42000, { id: 'big', title: 'Magnum', source: 'kaspi', stmt: 's' });
  const a = op('2026-11-21', 8000, { id: 'a', title: 'Технодом', cat: 'shop', source: 'kaspi', stmt: 's' }), b = { ...a, id: 'b' };
  const cafe = op('2026-11-22', 30000, { id: 'cafe', title: 'Ресторан', cat: 'cafe', source: 'kaspi', stmt: 's' });
  const all = [...base, ...nov, big, a, b, cafe], odd = unusual(all, '2026-11', '2026-12-05');
  assert.deepEqual(odd.map(x => [x.kind, x.op?.id]).slice(0, 3), [['double', 'b'], ['place', 'big'], ['cat', 'cafe']]);
  assert.equal(unusual(all, '2026-11', '2026-12-05', [odd[0].id])[0].kind, 'place');
  // Проезд по одной цене несколько раз в день — это норма
  const bus = [1, 2].map(i => op('2026-11-23', 1000, { id: 'bus' + i, title: 'Онай', cat: 'transport', source: 'kaspi', stmt: 's' }));
  assert.equal(unusual([...base, ...bus], '2026-11', '2026-12-05').length, 0);
});
test('без истории ничего не выдумываем', () => {
  const one = [op('2026-11-03', 90000, { stmt: 's' }), op('2026-11-04', 1000, { stmt: 's' })];
  assert.equal(usual(one, '2026-11'), null);
  assert.deepEqual(unusual(one, '2026-11', '2026-12-05'), []);
  assert.deepEqual(tips(one, '2026-11'), []);
});
test('совет: разница с обычным месяцем', () => {
  const nov = [...Array(10)].map((_, i) => op(day('2026-11', i + 1), 6000, { id: 'k' + i, title: 'Кафе 1', cat: 'cafe' })), all = [...steady(), ...nov], u = usual(all, '2026-11')!.cafe;
  const tip = tips(all, '2026-11')[0];
  assert.deepEqual([tip.id, tip.save], ['back:cafe', 60000 - u]);
});
test('лимиты по прошлым тратам', () => {
  const s = suggestLimits(steady(), '2026-11-05')!;
  assert.deepEqual(s.from, ['2026-10', '2026-09', '2026-08']);
  assert.ok(s.cats.food >= 70000 && s.cats.food % 5000 === 0 && s.total >= s.cats.food + s.cats.cafe - 5000);
  assert.equal(suggestLimits([op('2026-11-03', 500)], '2026-11-05'), null);
});
test('открываем последний месяц с данными, темп считается нарастающим итогом', () => {
  const ops = steady();
  assert.equal(lastMonth(ops, '2026-12-02'), '2026-10');
  assert.equal(lastMonth([], '2026-12-02'), '2026-12');
  const p = pace([op('2026-10-02', 10), op('2026-11-01', 5), op('2026-11-03', 7)], '2026-11', '2026-11-03');
  assert.deepEqual([p.cur, p.was!.slice(0, 3)], [[5, 5, 12], [0, 10, 10]]);
});
test('понятность трат растёт с каждым ответом', () => {
  const x = (id: string, title: string, cat: string, amount: number) => op('2026-11-05', amount, { id, title, cat, source: 'kaspi', stmt: 's' });
  const ops = [x('1', 'Magnum', 'food', 4000), x('2', 'ИП Сериков', 'other', 3000), x('3', 'Перевод: Айдос К.', 'transfer', 3000)];
  assert.equal(clarity(ops, {}).pct, 40);
  assert.deepEqual(pending(ops, {}).map(u => [u.title, !!u.person]), [['ИП Сериков', false], ['Айдос К.', true]]);
  const next = ops.map(o => (o.id === '2' ? { ...o, cat: 'cafe' } : o));
  assert.equal(clarity(next, { 'ип сериков': 'cafe' }).pct, 70);
  assert.equal(clarity(next, { 'ип сериков': 'cafe', 'перевод: айдос к.': 'transfer' }).pct, 100);
});
