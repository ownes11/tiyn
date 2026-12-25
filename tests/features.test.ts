import test from 'node:test';
import assert from 'node:assert/strict';
import { alerts } from '../lib/alerts.ts';
import { balances } from '../lib/debts.ts';
import { toCsv } from '../lib/export.ts';
import { findRegular, regular, usualIncome } from '../lib/plans.ts';
import { parseQuick } from '../lib/quick.ts';
import { fromQr, fromText, priceChange, receiptCat, sameOp } from '../lib/receipt.ts';
import { unknown } from '../lib/review.ts';
import { cashLeft, counted, sum } from '../lib/stats.ts';
import { op, profile } from './helpers.ts';

test('наличные: снятие уменьшается на записанные траты и не считается дважды', () => {
  const w = op('2026-11-01', 40000, { source: 'kaspi', cat: 'withdraw', title: 'Снятие наличных' }), a = op('2026-11-03', 15000), b = op('2026-11-04', 5000);
  assert.equal(cashLeft([b, a, w]).get(w.id)!.left, 20000);
  assert.equal(sum(counted([w, a, b])), 40000);
  assert.equal(sum(counted([w])), 40000);
  // Человек сам указал снятие: берём из него, а не из более раннего
  const w2 = op('2026-11-10', 30000, { source: 'halyk', cat: 'withdraw', title: 'Снятие 2' }), c = op('2026-11-10', 35000, { wallet: w2.id }), left = cashLeft([w, w2, c]);
  assert.deepEqual([left.get(w2.id)!.left, left.get(w.id)!.left], [0, 35000]);
  assert.equal(sum(counted([w, w2, c])), 70000);
  // Наличных потрачено больше, чем снято: лишнее тоже трата
  assert.equal(sum(counted([w, op('2026-11-05', 50000)])), 50000);
});
test('регулярные платежи находятся сами, рост цены виден', () => {
  const n = (m: string, amount: number) => op(m + '-05', amount, { title: 'Netflix', cat: 'subs', source: 'kaspi' });
  const ops = [n('2026-09', 4000), n('2026-10', 4000), n('2026-11', 5000), ...[3, 9, 17].map(d => op(`2026-11-${String(d).padStart(2, '0')}`, 2000, { title: 'Кофейня', cat: 'cafe' }))];
  const [r, ...rest] = findRegular(ops, '2026-12-02');
  assert.deepEqual([r.title, r.amount, r.was, r.next, rest.length], ['Netflix', 5000, 4000, '2026-12-05', 0]);
  const p = profile({ plans: [{ id: 'p', title: 'Телефон', amount: 20000, day: 10, cat: 'loan', count: 3, start: '2026-10' }] });
  assert.deepEqual(regular(ops, p, '2026-12-02').map(x => [x.title, x.paid]), [['Netflix', undefined], ['Телефон', 2]]);
  assert.deepEqual(regular(ops, p, '2026-12-20').map(x => x.title), ['Netflix']);
  assert.equal(regular(ops, { ...p, notPlans: [r.id] }, '2026-12-02').length, 1);
  const kinds = alerts(ops, p, '2026-12-02').map(a => a.kind);
  assert.ok(kinds.includes('plans') && kinds.includes('prices'));
  assert.equal(alerts(ops, { ...p, off: ['plans', 'prices'] }, '2026-12-02').length, 0);
});
test('обычный доход считается по полным месяцам', () => {
  const s = (m: string, a: number) => op(m + '-01', a, { kind: 'in', cat: 'salary', source: 'kaspi' });
  assert.equal(usualIncome([s('2026-10', 100), s('2026-11', 200), s('2026-12', 9000)], '2026-12-05'), 150);
});
test('қарыз: не трата, частичный возврат уменьшает долг', () => {
  const ops = [op('2026-11-01', 30000, { cat: 'debt', title: 'Перевод: Ержан К.', source: 'kaspi' }), op('2026-11-10', 10000, { kind: 'in', cat: 'debt-in', title: 'Перевод: Ержан К.', source: 'kaspi' })];
  assert.deepEqual(balances(ops).map(b => [b.name, b.sum]), [['Ержан К.', 20000]]);
  assert.equal(counted(ops).length, 0);
  assert.ok(alerts(ops, profile(), '2026-12-02').some(a => a.kind === 'debts'));
});
test('лимиты: предупреждение при 80% и 100%', () => {
  const ops = [op('2026-12-01', 85)], at = (total: number) => alerts(ops, profile({ limits: { total, cats: {} } }), '2026-12-02').map(a => a.tone);
  assert.deepEqual([at(200), at(100), at(80), at(0)], [[], ['y'], ['r'], []]);
});
test('чек: точные данные из QR-кода', () => {
  const r = fromQr('https://consumer.example.kz/?i=123&f=0101&s=6190.00&t=20261120T184205')!;
  assert.deepEqual([r.sum, r.date, r.time], [6190, '2026-11-20', '18:42']);
  for (const bad of ['просто текст', 'https://example.kz/', 'javascript:alert(1)', 'https://e.kz/?s=0&t=20261120T1842', 'https://e.kz/?s=5&t=20269920T1842']) assert.equal(fromQr(bad), null, bad);
});
test('чек: сумма, дата и товары с фотографии', () => {
  const r = fromText('ТОО "Magnum Cash&Carry"\nБИН 000000000000\n1. Молоко 2,5% 1л\n1 шт x 690,00 = 690,00\n2. Хлеб пшеничный\n2 шт x 160,00 = 320,00\nИТОГО: 1 010,00\nв т.ч. НДС 108,21\n20.11.2026 18:42', '2026-12-02');
  assert.deepEqual([r.shop, r.sum, r.date, r.items], ['Magnum', 1010, '2026-11-20', [{ name: 'Молоко 2,5% 1л', sum: 690 }, { name: 'Хлеб пшеничный', sum: 320 }]]);
  assert.equal(receiptCat(r, {}), 'food');
  // Русская модель читает латиницу похожими буквами
  assert.equal(fromText('1То0 Мадпит Са5Ъ&Саггу\nИТОГО 500', '2026-12-02').shop, 'Magnum');
  assert.equal(fromText('ТОО "Береке"\nИТОГО 500', '2026-12-02').shop.includes('Береке'), true);
  assert.deepEqual(fromText('', '2026-12-02').items, []);
});
test('чек к уже загруженной покупке и изменение цены', () => {
  const buy = op('2026-11-20', 1010, { source: 'kaspi', title: 'Magnum' }), old = op('2026-10-20', 600, { items: [{ name: 'Молоко', sum: 600 }] });
  assert.equal(sameOp([old, buy], { sum: 1010, date: '2026-11-21', url: '' })?.id, buy.id);
  assert.equal(sameOp([buy], { sum: 1010, date: '2026-11-25', url: '' }), null);
  assert.deepEqual(priceChange([old], { name: 'молоко', sum: 690 }, '2026-11-20'), { pct: 15, was: 600, date: '2026-10-20' });
});
test('голос: суммы словами на русском и казахском', () => {
  const q = (s: string) => parseQuick(s).map(d => [d.title, d.amount]);
  assert.deepEqual(q('кофе девятьсот'), [['Кофе', 900]]);
  assert.deepEqual(q('такси полторы тысячи и обед две тысячи триста'), [['Такси', 1500], ['Обед', 2300]]);
  assert.deepEqual(q('такси бір мың бес жүз'), [['Такси', 1500]]);
  assert.deepEqual(q('хлеб сто двадцать, молоко пятьсот'), [['Хлеб', 120], ['Молоко', 500]]);
  assert.deepEqual(q('два кофе 1800'), [['Два кофе', 1800]]);
});
test('уточнение категорий: самые дорогие места сначала, отвеченные не повторяются', () => {
  const s = { stmt: 'x', cat: 'other', source: 'kaspi' as const }, ops = [op('2026-11-01', 100, { ...s, title: 'A' }), op('2026-11-02', 900, { ...s, title: 'B' }), op('2026-11-03', 100, { ...s, title: 'B' }), op('2026-11-03', 5, { title: 'C', cat: 'other' })];
  assert.deepEqual(unknown(ops, {}).map(u => [u.title, u.total]), [['B', 1000], ['A', 100]]);
  assert.deepEqual(unknown(ops, { b: 'other' }).map(u => u.title), ['A']);
});
test('таблица CSV не ломается от кавычек и формул', () => {
  const s = toCsv([op('2026-11-01', 1500.5, { title: '=1+1', note: 'он сказал "да"; ок' })]);
  assert.ok(s.startsWith('\ufeff')); assert.match(s, /"'=1\+1"/); assert.match(s, /"он сказал ""да""; ок"/); assert.match(s, /"1500,5"/);
});
