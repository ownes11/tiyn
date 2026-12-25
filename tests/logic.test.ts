import test from 'node:test';
import assert from 'node:assert/strict';
import { calc, parseQuick, press } from '../lib/quick.ts';
import { guess } from '../lib/categories.ts';
import { allowance, delta, sum } from '../lib/stats.ts';
import { addDays, addMonths, daysIn, weekStart } from '../lib/dates.ts';
import { demoOps } from '../lib/demo.ts';
import { QUESTIONS } from '../lib/answers.ts';
import type { Op } from '../lib/types.ts';

const op = (date: string, amount: number, x: Partial<Op> = {}): Op =>
  ({ id: date + amount, kind: 'out', title: 'X', amount, cat: 'food', source: 'cash', date, note: '', excluded: false, createdAt: 0, ...x });
const q = (s: string) => parseQuick(s).map(d => [d.title, d.amount, d.cat]);

test('быстрый ввод', () => {
  assert.deepEqual(q('такси до работы 1500 и шаурма 1200'), [['Такси до работы', 1500, 'transport'], ['Шаурма', 1200, 'cafe']]);
  assert.deepEqual(q('кофе 900'), [['Кофе', 900, 'cafe']]);
  assert.deepEqual(q('такси 1 500 тг, обед 2,5 тысячи'), [['Такси', 1500, 'transport'], ['Обед', 2500, 'cafe']]);
  assert.deepEqual(q('1500 такси'), [['Такси', 1500, 'transport']]);
  assert.deepEqual(q('хлеб и молоко 900'), [['Хлеб и молоко', 900, 'food']]);
  assert.deepEqual(q('такси 1500 шаурма 1200'), [['Такси', 1500, 'transport'], ['Шаурма', 1200, 'cafe']]);
  assert.deepEqual(q('вода 2 литра 400'), [['Вода 2 литра', 400, 'food']]);
  assert.deepEqual(q('бензин 10к'), [['Бензин', 10000, 'transport']]);
  assert.deepEqual(q('такси 1500 тенге'), [['Такси', 1500, 'transport']]);
  assert.deepEqual(q('просто текст'), []);
  assert.equal(parseQuick('зарплата 450 000')[0].kind, 'in');
});
test('категории', () => {
  assert.equal(guess('Настойка').cat, 'other');
  assert.equal(guess('Свадебный той').cat, 'gift');
  assert.equal(guess('X', { x: 'home' }).cat, 'home');
  assert.equal(guess('constructor').cat, 'other');
});
test('калькулятор', () => {
  assert.equal(calc('1200+300−50'), 1450);
  assert.equal(calc('100−500'), 0);
  assert.equal(['1', '5', '000', '+', '0', '5'].reduce(press, '0'), '15000+5');
  assert.equal(press('0', '000'), '0');
});
test('даты', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(daysIn('2028-02'), 29);
  assert.equal(weekStart('2026-12-27'), '2026-12-21');
});
test('сравнение берёт те же числа прошлого месяца, исключённые операции не считаются', () => {
  const ops = [op('2026-11-05', 1000), op('2026-11-28', 9000), op('2026-12-03', 1500), op('2026-12-04', 700, { excluded: true })];
  assert.equal(delta(ops, '2026-12', '2026-12-10').pct, 50);
  assert.equal(delta(ops, '2026-11', '2026-12-10').pct, null);
});
test('сколько можно сегодня', () => {
  const ops = [op('2026-12-01', 10000), op('2026-12-22', 3000)];
  assert.deepEqual(allowance(ops, { total: 110000, cats: {} }, '2026-12-22'), { today: 7000, daysLeft: 10, left: 97000 });
  assert.equal(allowance(ops, { total: 0, cats: {} }, '2026-12-22'), null);
});
test('тестовые данные не уходят в будущее, ответы считаются в любой день и на пустых данных', () => {
  for (const now of ['2026-12-25', '2027-01-01', '2028-02-29', '2027-03-31']) {
    const ops = demoOps(now);
    assert.ok(ops.length > 100 && ops.every(o => o.date <= now && o.amount > 0));
    assert.ok(sum(ops) > 0);
    for (const x of QUESTIONS) { assert.doesNotMatch(JSON.stringify([x.run(ops, now), x.run([], now)]), /NaN|undefined|Infinity/); }
  }
});
