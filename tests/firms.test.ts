import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVITIES, activityOf, MANY } from '../lib/oked.ts';
import { find, firmKey, hash32, pack, recognize, unpack } from '../lib/firms.ts';
import { approx, clarity, nearby, pending } from '../lib/review.ts';
import { tidy } from '../lib/merchants.ts';
import { KK } from '../lib/kk.ts';
import { op } from './helpers.ts';

const n = (label: string) => ACTIVITIES.findIndex(a => a.label === label) + 1;
const reg = (rows: Record<string, number>) => unpack(pack(new Map(Object.entries(rows).map(([k, v]) => [hash32(firmKey(k)!), v])), '2026-12-25'));

test('название ТОО не обрезается', () => {
  assert.equal(tidy('ТОО "JSI.KZ"'), 'ТОО "JSI.KZ"');
  assert.equal(tidy('TOO "ALMATY TRADE" ALMATY KZ'), 'TOO "Almaty Trade"');
  assert.equal(tidy('MAGNUM 1234 ALMATY KZ'), 'Magnum');
});
test('одна компания узнаётся в разных записях названия', () => {
  const key = firmKey('ТОО "Рахат"');
  for (const x of ['TOO RAKHAT', 'TOO "RAKHAT" ALMATY KZ', 'Рахат, ТОО', 'Товарищество с ограниченной ответственностью "Рахат"', '"Рахат" жауапкершілігі шектеулі серіктестігі', 'ЖШС «Рахат»', 'Оплата по счету ТОО Рахат']) assert.equal(firmKey(x), key, x);
  // Кириллическая К вместо латинской K
  assert.equal(firmKey('ТОО "JSI.КZ"'), firmKey('ТОО "JSI.KZ"'));
  for (const x of ['ИП Сериков', 'Magnum', 'Перевод: Айдос К.', 'ТООЛ', 'ТОО']) assert.equal(firmKey(x), null, x);
});
test('код ОКЭД превращается в вид деятельности', () => {
  for (const [code, label] of [['47911', 'Интернет-магазин'], ['47.11.1', 'Продукты и напитки'], ['56101', 'Кафе и рестораны'], ['46900', 'Оптовая торговля'], ['46390', 'Продукты и напитки'], ['85590', 'Обучение'], ['95110', 'Ремонт техники и вещей'], ['', '']] as const) assert.equal(ACTIVITIES[activityOf(code) - 1]?.label ?? '', label, code);
});
test('файл реестра читается обратно, чужого названия в нём нет', () => {
  const r = reg({ 'ТОО "Рахат"': n('Продукты и напитки'), 'ТОО "Арай"': MANY, 'ТОО "JSI.KZ"': n('Интернет-магазин') });
  assert.equal(r.date, '2026-12-25');
  assert.equal(find(r, 'TOO RAKHAT'), n('Продукты и напитки'));
  assert.equal(find(r, 'ТОО Арай'), MANY);
  assert.equal(find(r, 'ТОО Неизвестно'), 0);
  assert.throws(() => unpack(new Uint8Array(40)));
});
test('категория по реестру примерная, а ответ человека важнее', () => {
  const r = reg({ 'ТОО "JSI.KZ"': n('Интернет-магазин'), 'ТОО "Консалт"': n('Услуги для бизнеса') }), st = { stmt: 'a', source: 'kaspi' as const, cat: 'other' };
  const ops = [op('2026-11-05', 900, { ...st, id: '1', title: 'ТОО "JSI.KZ"', raw: 'ТОО "JSI.KZ"' }), op('2026-11-05', 100, { ...st, id: '2', title: 'ТОО "Консалт"', raw: 'ТОО "Консалт"' }), op('2026-11-05', 50, { ...st, id: '3', title: 'Magnum', raw: 'MAGNUM', cat: 'food' })];
  const done = recognize(ops, {}, r);
  assert.deepEqual(done.map(o => [o.id, o.cat, o.soft ?? false]), [['1', 'shop', true], ['2', 'other', false]]);
  assert.deepEqual(recognize(ops, { 'тоо "jsi.kz"': 'home' }, r).map(o => o.id), ['2']);
  const all = ops.map(o => done.find(x => x.id === o.id) ?? o);
  assert.deepEqual([clarity(all, {}).pct, clarity(all, {}).soft], [90, 86]);
  assert.deepEqual(approx(all).map(u => u.key), ['тоо "jsi.kz"']);
  const q = pending(all, {});
  assert.deepEqual(q.map(u => u.title), ['ТОО "Консалт"']);
  assert.deepEqual(nearby(all, q[0])[0].same, ['Magnum', 'ТОО "JSI.KZ"']);
});
test('у каждого вида деятельности есть казахский перевод', () => assert.deepEqual(ACTIVITIES.map(a => a.label).filter(x => !KK[x]), []));
