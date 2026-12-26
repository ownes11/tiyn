import test from 'node:test';
import assert from 'node:assert/strict';
import { guess } from '../lib/categories.ts';
import { choices, mark, relativeOf, section, unmark } from '../lib/section.ts';
import { fromBackup, toBackup } from '../lib/backup.ts';
import { op, profile } from './helpers.ts';

const P = (date: string, amount: number, who: string, x = {}) => op(date, amount, { title: 'Перевод: ' + who, cat: 'transfer', source: 'kaspi', ...x });
const ops = [
  P('2026-11-03', 20000, 'Данияр М.'), P('2026-12-03', 30000, 'Данияр М.'), P('2026-12-08', 5000, 'Данияр М.', { kind: 'in', cat: 'people-in' }), P('2026-12-09', 10000, 'Аружан М.'),
  op('2026-12-05', 15000, { title: 'Smart Hub', cat: 'other', source: 'kaspi' }), op('2026-12-06', 45000, { title: 'Magnum', source: 'halyk' }),
];
const put = (all: typeof ops, r: { ops: typeof ops }) => all.map(o => r.ops.find(x => x.id === o.id) ?? o);

test('близкий отмечается один раз, раздел «Семья» считает все его переводы', () => {
  const r = mark(ops, {}, 'перевод: данияр м.', 'family'), all = put(ops, r), v = section(all, 'family', '2026-12');
  assert.equal(r.rules['перевод: данияр м.'], 'family');
  assert.equal(v.total, 30000); assert.equal(v.year, 50000); assert.equal(v.back, 5000); assert.equal(v.share, 30);
  assert.deepEqual(v.lines.map(x => [x.name, x.total, x.count, x.back]), [['Данияр М.', 30000, 1, 5000]]);
  assert.deepEqual(v.bars.slice(-2).map(b => b.total), [20000, 30000]);
  // Деньги, которые он прислал, остаются доходом
  assert.equal(all.find(o => o.kind === 'in')!.cat, 'people-in');
  // Следующая выписка узнаёт его сама
  assert.equal(guess('Перевод: Данияр М.', r.rules).cat, 'family');
  const u = unmark(all, r.rules, 'перевод: данияр м.', 'family');
  assert.deepEqual(u.rules, {}); assert.ok(u.ops.length === 2 && u.ops.every(o => o.cat === 'transfer'));
});
test('наличные «Данияр М.» и перевод ему складываются в одну строку', () => {
  const all = [...put(ops, mark(ops, {}, 'перевод: данияр м.', 'family')), op('2026-12-10', 7000, { title: 'Данияр М.', cat: 'family' })];
  assert.deepEqual(section(all, 'family', '2026-12').lines.map(x => [x.total, x.count]), [[37000, 2]]);
});
test('в «Работу» попадают и места, и люди, в списке семьи только люди', () => {
  const all = put(ops, mark(ops, {}, 'smart hub', 'work'));
  assert.equal(section(all, 'work', '2026-12').total, 15000);
  assert.equal(choices(all, 'work')[0].title, 'Smart Hub');
  assert.deepEqual(choices(all, 'family').map(x => x.name), ['Данияр М.', 'Аружан М.']);
  assert.equal(unmark(put(all, mark(all, {}, 'magnum', 'work')), {}, 'magnum', 'work').ops[0].cat, 'food');
});
test('долг возвращается в обычные переводы, если человека отметили близким', () => {
  const d = mark(ops, {}, 'перевод: данияр м.', 'debt'), all = put(ops, d);
  assert.equal(all.find(o => o.kind === 'in')!.cat, 'debt-in');
  const f = mark(all, d.rules, 'перевод: данияр м.', 'family');
  assert.equal(f.ops.find(o => o.kind === 'in')!.cat, 'people-in'); assert.equal(f.rules['+перевод: данияр м.'], undefined);
});
test('слова про работу и семью', () => {
  for (const x of ['Такси по работе', 'Рабочий телефон', 'Командировка в Астану', 'Коворкинг', 'ИП Kovorking Center', 'FACEBK *ADS', 'Жұмысқа такси']) assert.equal(guess(x).cat, 'work', x);
  for (const x of ['Мужу', 'Жене на продукты', 'Сыну', 'Дочери']) assert.equal(relativeOf(x, {}) !== undefined, true, x);
  assert.equal(guess('Сыну').cat, 'family');
  // Похожие слова и имена не путаются
  assert.equal(guess('Подработка').cat, 'side'); assert.equal(guess('Канцтовары').cat, 'study'); assert.equal(guess('Google').cat, 'subs'); assert.equal(guess('Мужская одежда').cat, 'shop');
  for (const x of ['Перевод: Мамыр Е.', 'Перевод: Балауса К.', 'Перевод: Ағабек Т.']) assert.equal(relativeOf(x, {}), undefined, x);
  assert.equal(relativeOf('Перевод: Данияр М.', { 'данияр м.': 'husband' }), 'husband');
});
test('отметки о близких сохраняются в резервной копии', () => {
  assert.deepEqual(fromBackup(toBackup({ ops, profile: profile({ family: { 'данияр м.': 'husband' } }) }, ''))!.profile.family, { 'данияр м.': 'husband' });
});
