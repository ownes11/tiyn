import test from 'node:test';
import assert from 'node:assert/strict';
import { free } from '../lib/free.ts';
import { refs, unseen } from '../lib/ai.ts';
import { marked, OFF } from '../supabase/functions/ask/rules.ts';
import { setLang } from '../lib/i18n.ts';
import { op } from './helpers.ts';

const NOW = '2026-12-20';
const ops = [
  op('2026-12-02', 3000, { title: 'Кофейня', cat: 'cafe', source: 'kaspi' }), op('2026-12-12', 5000, { title: 'IP Venerdi', cat: 'cafe', source: 'halyk' }),
  op('2026-11-05', 7000, { title: 'Кофейня', cat: 'cafe', source: 'kaspi' }), op('2026-12-03', 20000, { title: 'Magnum', cat: 'food', source: 'kaspi' }), op('2026-12-04', 15000, { title: 'Ресторан Navat', cat: 'rest', source: 'kaspi' }),
  op('2026-12-05', 40000, { title: 'Перевод: Мама', cat: 'transfer', source: 'kaspi' }), op('2026-06-05', 10000, { title: 'Перевод: Мама', cat: 'transfer', source: 'kaspi' }), op('2026-12-06', 2000, { title: 'Перевод: Ержан К.', cat: 'transfer', source: 'kaspi' }),
  op('2026-12-01', 300000, { kind: 'in', title: 'Зарплата', cat: 'salary', source: 'kaspi' }), op('2025-12-10', 900, { title: 'Кофейня', cat: 'cafe', source: 'kaspi' }),
];
const say = (q: string) => free(q, ops, NOW)?.text.replace(/\u00a0/g, ' ') ?? null;

test('простые вопросы Tiyn считает сам', () => {
  assert.match(say('Сколько ушло на кафе в этом месяце?')!, /Кафе, Декабрь 2026: 8 000 ₸/);
  assert.match(say('сколько я потратил на кафе в ноябре')!, /Ноябрь 2026: 7 000 ₸/);
  assert.match(say('Сколько потратила на кафе и рестораны в декабре?')!, /: 23 000 ₸/);
  assert.match(say('сколько ушло на кафе в декабре 2025')!, /Декабрь 2025: 900 ₸/);
  assert.match(say('Сколько я перевёл маме в этом году?')!, /Мама, 2026: 50 000 ₸/);
  assert.match(say('сколько перевел Ержану')!, /Ержан К\..*: 2 000 ₸/);
  assert.match(say('Сколько раз я был в кофейне?') ?? 'null', /null/); // «был» непонятно, лучше отдать ИИ
  assert.match(say('сколько раз магнум в декабре')!, /1 операция на 20 000 ₸/);
  assert.match(say('Сколько потратил с каспи в декабре?')!, /Kaspi, Декабрь 2026: 80 000 ₸/);
  assert.match(say('Сколько пришло в этом году?')!, /Доходы, 2026: 300 000 ₸/);
  assert.match(say('какая зарплата в декабре')!, /300 000 ₸/);
  assert.match(say('Самая большая трата в этом месяце')!, /самая крупная операция 40 000 ₸/);
  assert.match(say('На что уходит больше всего?')!, /Больше всего ушло сюда/);
  assert.match(say('Сколько ушло на продукты в прошлом месяце')!, /операций не нашлось/);
  const f = free('сколько ушло на кафе в ноябре', ops, NOW)!;
  assert.deepEqual(f.open, { from: '2026-11-01', to: '2026-11-30', cat: 'cafe' });
});
test('переводы людям: имя с буквой фамилии, «за год» и кто кому перевёл', () => {
  const mine = [op('2026-12-06', 2000, { title: 'Перевод: Алишер А.', cat: 'transfer' }), op('2026-02-06', 5000, { title: 'Перевод: Алишер А.', cat: 'transfer' }), op('2025-12-01', 9000, { title: 'Перевод: Алишер А.', cat: 'transfer' }),
    op('2026-12-07', 700, { title: 'Перевод: Алишер К.', cat: 'transfer' }), op('2026-12-08', 400, { kind: 'in', title: 'Перевод: Алишер А.', cat: 'people' })];
  const ask = (q: string) => free(q, mine, NOW)?.text.replace(/\u00a0/g, ' ') ?? 'null';
  assert.match(ask('Сколько за год я перевела Алишер А'), /Алишер А\., последние 12 месяцев: 7 000 ₸/);
  assert.match(ask('Сколько за год я перевела Алишеру'), /: 7 700 ₸/);
  assert.match(ask('сколько я скинул Алишеру А. за последние 3 месяца'), /: 2 000 ₸/);
  assert.match(ask('Сколько мне перевел Алишер за год?'), /: 400 ₸/);
  assert.match(ask('Сколько перевёл мне Алишер А за полгода?'), /: 400 ₸/);
  assert.match(ask('Сколько переводов Алишеру А в этом году'), /: 7 000 ₸/);
  assert.equal(ask('Сколько за год я перевела Алишер Б'), 'null');
});
test('всё, что понятно не до конца, уходит ИИ', () => {
  for (const q of ['На чём я могу сэкономить?', 'Почему расходы выросли?', 'Почему в декабре ушло больше на кафе?', 'Хватит ли денег до конца месяца?', 'Можно купить телефон за 250 000 ₸?', 'Сколько денег у меня?', 'сколько ушло на кафе в ноябре и декабре', 'сколько ушло на всё кроме кафе', 'сколько не ушло на кафе',
    'сколько ушло на кафе до 15 декабря', 'сколько в среднем ушло на кафе', 'сколько потратил и сколько получил', 'сколько стоит кофе', 'Кто президент?', 'привет', '', 'сколько ушло на Айгуль', 'сколько ушло на кафе маме']) assert.equal(say(q), null, q);
  assert.equal(free('сколько ушло на кафе', [], NOW), null);
});
test('слова уже категории: такси, бензин, кофе', () => {
  const mine = [op('2026-11-03', 1500, { title: 'Яндекс Go', cat: 'transport' }), op('2026-11-04', 1000, { title: 'inDrive', cat: 'transport' }), op('2026-11-05', 700, { title: 'Такси', cat: 'transport', source: 'cash' }), op('2026-10-05', 900, { title: 'Яндекс Go', cat: 'transport' }),
    op('2026-11-06', 9000, { title: 'Qazaq Oil', cat: 'transport' }), op('2026-11-07', 200, { title: 'Онай', cat: 'transport' }), op('2026-11-08', 5000, { title: 'Перевод: Максим', cat: 'transfer' }), op('2026-11-09', 1200, { title: 'Starbucks', cat: 'cafe' }),
    op('2026-11-10', 3000, { title: 'Uber Eats', cat: 'cafe' }), op('2026-11-11', 4000, { title: 'IP Best Pharm', cat: 'health' })];
  const ask = (q: string) => free(q, mine, NOW)?.text.replace(/\u00a0/g, ' ') ?? 'null';
  assert.match(ask('Сколько я потратил на такси в ноябре?'), /^Такси \(.*Яндекс Go.*\), Ноябрь 2026: 3 200 ₸\. Всего 3 операции/);
  assert.match(ask('сколько раз такси в ноябре'), /3 операции на 3 200 ₸/);
  assert.match(ask('Самая большая трата на такси в ноябре'), /1 500 ₸/);
  assert.match(ask('сколько ушло на бензин в ноябре'), /: 9 000 ₸/);
  assert.match(ask('сколько ушло на такси и бензин в ноябре'), /: 12 200 ₸/);
  assert.match(ask('сколько ушло на кофе в ноябре'), /: 1 200 ₸/);
  assert.match(ask('сколько ушло на доставку еды в ноябре'), /: 3 000 ₸/);
  assert.match(ask('сколько потратила в аптеке в ноябре'), /: 4 000 ₸/);
  assert.match(ask('сколько ушло на автобус в ноябре'), /: 200 ₸/);
  assert.match(ask('сколько ушло на кино в ноябре'), /^Кино, Ноябрь 2026: операций не нашлось/);
  // Одно место можно открыть в «Операциях», несколько одним поиском нельзя
  assert.equal(free('сколько ушло на бензин в ноябре', mine, NOW)!.open?.q, 'Qazaq Oil');
  assert.equal(free('сколько ушло на такси в ноябре', mine, NOW)!.open, undefined);
  for (const q of ['сколько ушло на транспорт кроме такси', 'сколько стоит такси', 'сколько ушло на такси и кафе', 'сколько пришло за такси', 'как экономить на такси']) assert.equal(ask(q), 'null', q);
  setLang('kk');
  try { assert.match(ask('Қарашада таксиге қанша кетті?'), /3 200 ₸/); } finally { setLang('ru'); }
});
test('казахские вопросы', () => {
  setLang('kk');
  try { assert.match(say('Осы айда кафеге қанша кетті?')!, /8 000 ₸/); assert.match(say('Биыл қанша түсті?')!, /300 000 ₸/); assert.match(say('Мамаға биыл қанша жібердім?')!, /50 000 ₸/); assert.ok(say('Өткен айда ең үлкен шығын қандай?')); } finally { setLang('ru'); }
});
test('служебные метки ответа не попадают на экран', () => {
  assert.deepEqual(refs('Больше всего ушло на еду.\n[[3, 12]]'), { text: 'Больше всего ушло на еду.', nums: [3, 12] });
  assert.equal(refs('Итого 5 ₸.\n[[3, 1').text, 'Итого 5 ₸.');
  assert.equal(refs('Получал [P1').text, 'Получал [P1');
  assert.deepEqual(unseen('Было 12 500 ₸, стало 13 000 ₸, разница 500 ₸', '12500 13000'), ['500']);
  assert.deepEqual(marked(OFF + ' Я отвечаю только по тратам.'), { off: true, text: 'Я отвечаю только по тратам.' });
  assert.deepEqual(marked('[НЕ П'), { off: false, text: '' });
  assert.deepEqual(marked('[P1] получил больше'), { off: false, text: '[P1] получил больше' });
});
