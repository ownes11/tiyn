import test from 'node:test';
import assert from 'node:assert/strict';
import { guess } from '../lib/categories.ts';
import { recap } from '../lib/recap.ts';
import { upgrade } from '../lib/storage.ts';
import { op, profile } from './helpers.ts';

test('ресторан и кафе различаются по названию', () => {
  for (const x of ['Ресторан Алатау', 'TOO RESTORAN DASTARKHAN', 'Navat', 'NAVAT ALMATY', 'Del Papa', 'ИП Мейрамхана Арай', 'Steak House', 'Гастробар 12', 'Ужин в ресторане']) assert.equal(guess(x).cat, 'rest', x);
  for (const x of ['Кофейня', 'Coffee Boom', 'KFC', 'ИП Doner House', 'Столовая №1', 'Wolt', 'Обед', 'Ресторан быстрого питания', 'ИП Tandyr Nan']) assert.equal(guess(x).cat, 'cafe', x);
});
test('рестораны из старых выписок переносятся один раз, выбор человека не меняется', () => {
  const o = (id: string, title: string, x = {}) => op('2026-11-03', 9000, { id, title, raw: title, cat: 'cafe', source: 'kaspi', stmt: 's', ...x });
  const ops = [o('1', 'Navat'), o('2', 'Coffee Boom'), o('3', 'Del Papa'), o('4', 'Ресторан', { stmt: undefined })], { rev: _, ...old } = profile({ rules: { 'del papa': 'cafe' } });
  const d = upgrade({ ops, profile: old as ReturnType<typeof profile> });
  assert.deepEqual(d.ops.map(x => x.cat), ['rest', 'cafe', 'cafe', 'cafe']); assert.equal(d.profile.rev, 2);
  // После этого человек вернул место в кафе, и так и остаётся
  assert.equal(upgrade({ ...d, ops: d.ops.map(x => ({ ...x, cat: 'cafe' })) }).ops[0].cat, 'cafe');
});
test('за рестораны есть своё звание', () => {
  const ops = [...Array(5)].map((_, i) => op(`2026-11-0${i + 1}`, 15000, { id: 'r' + i, title: 'Navat', cat: 'rest' }));
  assert.equal(recap(ops, '2026-11', '2026-12-05')!.badge.name, 'Ресторанный критик');
});
