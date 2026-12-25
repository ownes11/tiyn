import test from 'node:test';
import assert from 'node:assert/strict';
import { blocks, digest, Names, request } from '../lib/ai.ts';
import { counted, inMonth, sum } from '../lib/stats.ts';
import { merge } from '../lib/import.ts';
import { demoOps } from '../lib/demo.ts';
import { op, profile, sample } from './helpers.ts';

const NOW = '2026-12-05';
const list = [
  op('2026-11-03', 30000, { title: 'Перевод: Мама', cat: 'transfer', source: 'kaspi' }),
  op('2026-11-09', 5000, { title: 'Перевод: Ержан К.', cat: 'home', source: 'kaspi', note: 'за секретный подарок' }),
  op('2026-11-10', 7000, { title: 'Перевод: Ержан А.', cat: 'debt', source: 'halyk' }),
  op('2026-11-12', 9000, { title: 'Перевод: карта Kaspi 4321', cat: 'transfer', source: 'halyk' }),
  op('2026-11-14', 4000, { title: 'Алие на той', cat: 'gift' }),
  op('2026-11-15', 1200, { title: 'Magnum', raw: 'TOO MAGNUM 77012345678' }),
  op('2026-11-16', 800, { title: 'Оплата +7 701 234 56 78', cat: 'other' }),
  op('2026-11-20', 450000, { kind: 'in', title: 'Перевод: Дамир С.', cat: 'people-in', source: 'kaspi' }),
];
const me = profile({ name: 'Аружан', phone: '7019998877', limits: { total: 200000, cats: { food: 50000 } },
  parties: [{ id: 'p', title: 'Той у Санжара', date: '2026-12-20', amount: 30000 }],
  statements: [{ id: 's', bank: 'kaspi', account: '5566', from: '2026-11-01', to: '2026-11-30', count: 3, at: 0, check: 'ok' }] });

test('в запрос к ИИ не попадают имена, телефон, номера карт и заметки', () => {
  const names = new Names(), data = digest(list, me, NOW, names), all = JSON.stringify(request(names.hide('Сколько я перевёл Ержану и маме?'), [], data, 'ru'));
  for (const x of ['Мама', 'маме', 'Ержан', 'Алие', 'Дамир', 'Аружан', 'Санжар', '9998877', '4321', '5566', '701 234', '77012345678', 'секретный']) assert.ok(!all.includes(x), x);
  assert.match(data, /Magnum: 2026-11 1200\/1/);
  assert.match(data, /\[P\d\]: 2026-11 30000\/1/);
});
test('метки в ответе снова становятся именами, а вопрос с именем находит нужного человека', () => {
  const n = new Names();
  digest(list, me, NOW, n);
  const mama = n.token('Перевод: Мама', true), k = n.token('Перевод: Ержан К.', true), a = n.token('Перевод: Ержан А.', true);
  assert.equal(n.hide('Сколько я отправил маме?'), `Сколько я отправил ${mama}?`);
  assert.equal(n.hide('Мамаға қанша жібердім?'), `${mama} қанша жібердім?`);
  assert.equal(n.hide('Ержану К. сколько'), `${k} сколько`);
  assert.deepEqual(n.hide('а Ержану?').match(/\[P\d+\]/g)!.sort(), [k, a].sort());
  assert.equal(n.hide('Почему выросли расходы на магазин?'), 'Почему выросли расходы на магазин?');
  assert.equal(n.show(`Чаще всего получал ${k}, потом ${mama}. [P`), 'Чаще всего получал Ержан К., потом Мама. ');
  assert.equal(n.show('[P99]'), 'человек');
  assert.equal(n.show(`Это ${k}. Ещё ${mama}.`), 'Это Ержан К. Ещё Мама.');
});
test('цифры в сводке те же, что на экранах приложения', async () => {
  const p = profile(); let ops = demoOps('2026-12-25');
  const s = digest(ops, p, '2026-12-25', new Names()), nov = inMonth(counted(ops), '2026-11');
  assert.ok(s.includes(`2026-11: доход ${sum(nov, 'in')}, расход ${sum(nov)}`), s.slice(0, 500));
  assert.ok(s.includes('Все операции выдуманы'));
  const a = merge([], [await sample('kaspi-noyabr'), await sample('halyk-noyabr')], p, 1);
  ops = a.add;
  const x = digest(ops, { ...p, statements: a.infos }, '2026-12-03', new Names()), real = inMonth(counted(ops), '2026-11');
  assert.ok(x.includes(`2026-11: доход ${Math.round(sum(real, 'in'))}, расход ${Math.round(sum(real))}`));
  assert.match(x, /После 2026-11-30 операции этого банка не загружены/);
  assert.ok(new TextEncoder().encode(x).length < 60_000);
});
test('пустые данные и длинная история не ломают запрос', () => {
  assert.match(digest([], profile(), NOW, new Names()), /^Сегодня: 2026-12-05/);
  const many = Array.from({ length: 900 }, (_, i) => op(`2026-${String(1 + (i % 11)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`, 100 + i, { id: 'm' + i, title: 'Место номер ' + (i % 200) }));
  const d = digest(many, me, NOW, new Names()), r = request('Итог?', Array.from({ length: 30 }, (_, i) => ({ sent: 'в' + i, a: 'о' + i })), d, 'kk');
  assert.ok(new TextEncoder().encode(JSON.stringify(r)).length < 100_000);
  assert.equal(r.length, 18); assert.equal(r[0].role, 'user'); assert.equal(r.at(-1)!.content, 'Итог?'); assert.match(r[0].content, /по-казахски/);
});
test('ответ делится на абзацы и списки, разметка убирается', () => {
  assert.deepEqual(blocks('## Итог\nВы потратили **12 500 ₸**.\n\n- кафе: 3 000 ₸\n* такси\n1. первое'), [
    { kind: 'p', lines: ['Итог'] }, { kind: 'p', lines: ['Вы потратили 12\u00a0500\u00a0₸.'] }, { kind: 'ul', lines: ['кафе: 3\u00a0000\u00a0₸', 'такси'] }, { kind: 'ol', lines: ['первое'] }]);
});
