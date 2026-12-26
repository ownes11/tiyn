import test from 'node:test';
import assert from 'node:assert/strict';
import { fromBackup, toBackup } from '../lib/backup.ts';
import { dropStatement, merge } from '../lib/import.ts';
import { guess } from '../lib/categories.ts';
import { unnamed } from '../lib/review.ts';
import { mark } from '../lib/section.ts';
import { canSplit, follow, split, unsplit } from '../lib/split.ts';
import { byCat, counted, sum } from '../lib/stats.ts';
import { upgrade } from '../lib/storage.ts';
import { op, profile, st } from './helpers.ts';

const gas = op('2026-11-10', 10000.5, { id: 'g', title: 'Sinooil', cat: 'transport', source: 'kaspi', stmt: 's', raw: 'Sinooil' });
test('бензин и сок из одной оплаты расходятся по категориям, а сумма не меняется', () => {
  const [a, b] = split(gas, { amount: 800, cat: 'food', title: '' }, 'p1')!;
  assert.deepEqual([a.amount, a.full, a.cat, b.amount, b.cat, b.part, b.raw], [9200.5, 10000.5, 'transport', 800, 'food', 'g', undefined]);
  assert.equal(sum(counted([a, b])), 10000.5); assert.deepEqual(byCat([a, b]), [['transport', 9200.5], ['food', 800]]);
  const [a2, c] = split(a, { amount: 200.5, cat: 'cafe', title: 'Кофе' }, 'p2')!;
  assert.deepEqual([a2.amount, a2.full, c.title], [9000, 10000.5, 'Кофе']);
  const back = unsplit([a2, b, c], c)!; assert.deepEqual([back.amount, back.full], [9200.5, 10000.5]);
  const all = unsplit([back, b], b)!; assert.deepEqual([all.amount, all.full], [10000.5, undefined]);
});
test('нельзя отделить всё, ноль, часть от части и снятие наличных', () => {
  for (const amount of [0, -5, 10000.5, 20000, NaN]) assert.equal(split(gas, { amount, cat: 'food', title: '' }, 'x'), null);
  assert.equal(canSplit({ ...gas, part: 'z' }), false); assert.equal(canSplit({ ...gas, cat: 'withdraw' }), false); assert.equal(canSplit({ ...gas, own: 'own' }), false);
});
test('название места у части не повторяется: общее правило не должно её менять', () => {
  const [a, b] = split(gas, { amount: 800, cat: 'food', title: 'sinooil' }, 'p')!;
  const m = mark([a, b], {}, 'sinooil', 'work'); assert.deepEqual(m.ops.map(o => o.id), ['g']);
});
test('правка части меняет остаток, правка даты переходит на части', () => {
  const [a, b] = split(gas, { amount: 800, cat: 'food', title: '' }, 'p')!;
  assert.equal(follow([a, b], b, { ...b, amount: 1000 })[0].amount, 9000.5);
  assert.equal(follow([a, b], a, { ...a, date: '2026-11-09' })[0].date, '2026-11-09');
});
test('повторная загрузка выписки не возвращает полную сумму', () => {
  const s = st('kaspi', [{ amount: -10000, details: 'Sinooil' }]), p = profile(), one = merge([], [s], p).add[0], [a, b] = split(one, { amount: 800, cat: 'food', title: '' }, 'p')!;
  const m = merge([a, b], [s], p); assert.deepEqual([m.add.length, m.dup, m.update.length, m.remove.length], [0, 1, 0, 0]);
  assert.deepEqual(dropStatement([a, b], one.stmt ? merge([], [s], p).infos : [], one.stmt!).remove.sort(), [a.id, b.id].sort());
  // Возврат всей покупки гасит и остаток, и часть
  const r = merge([a, b], [st('kaspi', [{ amount: 10000, type: 'refund', details: 'Sinooil', date: '2026-11-12' }], { from: '2026-11-11' })], p);
  if (r.add[0].cat === 'refund' || r.add[0].own === 'refund') assert.deepEqual(r.update.map(o => o.own), ['refund', 'refund']);
  else assert.fail('возврат не узнали: ' + r.add[0].cat);
});
test('разделённая ручная запись соединяется с выпиской и остаётся разделённой', () => {
  const mine = op('2026-11-10', 10000, { id: 'm', title: 'Заправка', cat: 'transport', source: 'kaspi' }), [a, b] = split(mine, { amount: 800, cat: 'food', title: '' }, 'p')!;
  const m = merge([a, b], [st('kaspi', [{ amount: -10000, details: 'Sinooil' }])], profile());
  assert.deepEqual([m.joined, m.add[0].amount, m.add[0].full, m.update[0].part === m.add[0].id, m.remove], [1, 9200, 10000, true, ['m']]);
});
test('резервная копия сохраняет части', () => {
  const ops = split(gas, { amount: 800, cat: 'food', title: '' }, 'p')!, d = fromBackup(toBackup({ ops, profile: profile() }, ''))!;
  assert.deepEqual(d.ops.map(o => [o.amount, o.full, o.part]), [[9200.5, 10000.5, undefined], [800, undefined, 'g']]);
});
test('садака и мечеть попадают в благотворительность, в том числе из старых данных', () => {
  for (const x of ['Садака', 'Мечеть Нур', 'ОФ Мешіт', 'Благотворительный фонд', 'SADAQA']) assert.equal(guess(x).cat, 'charity', x);
  assert.equal(guess('Цветы').cat, 'gift');
  const d = upgrade({ ops: [op('2026-11-01', 500, { title: 'Мечеть Нур', raw: 'Мечеть Нур', cat: 'gift', stmt: 's' }), op('2026-11-01', 500, { title: 'Navat', raw: 'Navat', cat: 'cafe', stmt: 's' })], profile: profile({ rev: 1 }) });
  // Рестораны уже переносили, поэтому второй раз кафе не трогаем
  assert.deepEqual(d.ops.map(o => o.cat), ['charity', 'cafe']); assert.equal(d.profile.rev, 2);
});
test('категория одного перевода не меняет остальные', () => {
  const x = (id: string, cat: string) => op('2026-11-0' + id, 5000, { id, title: 'Перевод: Ерлан К.', cat, source: 'kaspi', stmt: 's' });
  const u = unnamed([x('1', 'transport'), x('2', 'transfer')], {}); assert.deepEqual(u[0].ops.map(o => o.id), ['2']);
});
