import test from 'node:test';
import assert from 'node:assert/strict';
import { coverage, dropStatement, merge, OWN_RULE, statementId } from '../lib/import.ts';
import { asText, report } from '../lib/report.ts';
import { counted, inMonth, sum } from '../lib/stats.ts';
import { parseStatement, StatementError } from '../lib/bank/statement.ts';
import { op, profile, sample, st } from './helpers.ts';

const [kaspi, halyk, kaspiOct, halykOct, half] = await Promise.all(['kaspi-noyabr', 'halyk-noyabr', 'kaspi-oktyabr', 'halyk-oktyabr', 'kaspi-2-polovina-noyabrya'].map(sample));

test('образцы PDF читаются полностью, суммы сходятся с остатками', () => {
  for (const s of [kaspi, halyk, kaspiOct, halykOct, half]) {
    assert.equal(s.check, 'ok', statementId(s)); assert.equal(s.unread, 0); assert.ok(s.rows.length > 10); assert.ok(s.owner);
    assert.ok(s.rows.every(r => r.date >= s.from && r.date <= s.to && r.amount !== 0 && r.details));
  }
  assert.deepEqual([kaspi.bank, halyk.bank], ['kaspi', 'halyk']);
  assert.deepEqual([kaspi.from, kaspi.to], ['2026-11-01', '2026-11-30']);
});
test('Kaspi и Halyk вместе дают полный разбор месяца', () => {
  const p = profile(), m = merge([], [kaspi, halyk], p, 0);
  p.statements = m.infos;
  const r = report(m.add, p, '2026-11', '2026-12-02');
  assert.equal(m.add.length, kaspi.rows.length + halyk.rows.length);
  // Категории, банки и дни складываются в одну и ту же сумму
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≠ ${b}`);
  near(r.cats.reduce((s, c) => s + c.total, 0), r.total); near(r.src.kaspi + r.src.halyk + r.src.cash, r.total); near(r.days.reduce((a, b) => a + b, 0), r.total);
  for (const c of r.cats) near(c.places.reduce((s, x) => s + x.total, 0), c.total);
  // Ни один тенге не потерялся: траты и то, что в них не вошло, вместе равны всем списаниям из двух файлов
  const gone = [...kaspi.rows, ...halyk.rows].reduce((s, x) => s - Math.min(0, x.amount), 0), came = [...kaspi.rows, ...halyk.rows].reduce((s, x) => s + Math.max(0, x.amount), 0);
  near(r.total + r.skipped.reduce((s, x) => s + x.out, 0), gone); near(r.income + r.skipped.reduce((s, x) => s + x.in, 0), came);
  assert.ok(r.cover.every(c => c.c.full)); assert.ok(r.cats.length > 8); assert.ok(r.notes.length > 4); assert.ok(r.people.length);
  assert.match(asText(r), /Полный разбор трат: Ноябрь 2026/);
});
test('повторная загрузка и пересекающийся период не создают дублей', () => {
  const p = profile(), a = merge([], [kaspi, halyk], p, 0);
  p.statements = a.infos;
  const again = merge(a.add, [halyk, kaspi], p, 0);
  assert.deepEqual([again.add.length, again.dup, again.update.length], [0, a.add.length, 0]);
  const part = merge(a.add, [half], p, 0);
  assert.deepEqual([part.add.length, part.dup], [0, half.rows.length]);
  // И в обратном порядке: сначала половина месяца, потом целый
  const h = merge([], [half], profile(), 0), full = merge(h.add, [kaspi], profile({ statements: h.infos }), 0);
  assert.equal(h.add.length + full.add.length, kaspi.rows.length);
});
test('порядок загрузки банков не меняет итог', () => {
  const total = (ops: ReturnType<typeof merge>['add']) => sum(inMonth(counted(ops), '2026-11'));
  const both = merge([], [kaspi, halyk], profile(), 0), one = merge([], [halyk], profile(), 0), two = merge(one.add, [kaspi], profile({ statements: one.infos }), 0);
  const ops = [...one.add.map(o => two.update.find(u => u.id === o.id) ?? o), ...two.add];
  assert.equal(Math.round(total(ops)), Math.round(total(both.add)));
});
test('перевод из Kaspi в Halyk не трата и не доход', () => {
  const m = merge([], [st('kaspi', [{ amount: -50000, type: 'transfer', details: 'На карту Halyk Bank **2222' }]), st('halyk', [{ amount: 50000, type: 'transfer', details: 'Поступление перевода', date: '2026-11-11' }])], profile(), 0);
  assert.deepEqual(m.add.map(o => o.own), ['own', 'own']);
  // Та же сумма от человека остаётся доходом
  const n = merge([], [st('kaspi', [{ amount: -50000 }]), st('halyk', [{ amount: 50000, type: 'transfer', details: 'Поступление перевода' }])], profile(), 0);
  assert.deepEqual(n.add.map(o => o.own), [undefined, undefined]);
});
test('ручная запись о той же покупке не удваивает трату', () => {
  const mine = op('2026-11-10', 1000, { source: 'kaspi', title: 'Подарок маме', cat: 'gift', note: 'важно' });
  const m = merge([mine], [st('kaspi', [{}])], profile(), 0);
  assert.equal(m.joined, 1); assert.deepEqual(m.remove, [mine.id]);
  assert.deepEqual([m.add[0].title, m.add[0].cat, m.add[0].note], ['Подарок маме', 'gift', 'важно']);
});
test('возврат покупки гасит покупку', () => {
  const m = merge([], [st('kaspi', [{ amount: -9000, details: 'Zara' }, { amount: 9000, type: 'refund', details: 'Zara', date: '2026-11-15' }])], profile(), 0);
  assert.deepEqual(m.add.map(o => o.own), ['refund', 'refund']);
});
test('удалённое не возвращается, правила и курс применяются, выдуманное убирается', () => {
  const s = st('kaspi', [{ details: 'QWERTY 77' }, { details: 'Айгерим С.', type: 'transfer' }, { amount: -10, cur: 'USD', details: 'Shop' }]);
  const first = merge([], [s], profile({ rates: { USD: 500 } }), 0);
  assert.equal(first.add[2].amount, 5000); assert.equal(first.add[0].cat, 'other');
  const p = profile({ removed: [first.add[2].id], rates: { USD: 500 }, rules: { [first.add[0].title.toLowerCase()]: 'cafe', [first.add[1].title.toLowerCase()]: OWN_RULE } });
  const m = merge([op('2026-11-01', 5, { demo: true })], [s], p, 0);
  assert.equal(m.gone, 1); assert.equal(m.add[0].cat, 'cafe'); assert.equal(m.add[1].own, 'own'); assert.equal(m.remove.length, 1);
});
test('покрытие месяца и удаление выписки', () => {
  const list = merge([], [half], profile(), 0).infos;
  assert.deepEqual(coverage(list, 'kaspi', '2026-11', '2026-12-02'), { from: half.from, to: '2026-11-30', days: 16, full: false });
  assert.equal(coverage(list, 'halyk', '2026-11', '2026-12-02').days, 0);
  const a = merge([], [kaspi], profile(), 0), infos = [...a.infos, ...list], d = dropStatement(a.add, infos, a.infos[0].id);
  // Операции второй половины месяца есть и в другом файле, поэтому остаются
  assert.equal(d.update.length, half.rows.length); assert.equal(d.remove.length, a.add.length - half.rows.length);
});
test('чужой файл отклоняется с понятной причиной', () => {
  const code = (text: string[]) => { try { parseStatement(text.map((t, i) => ({ page: 1, y: 800 - i * 10, text: t }))); return 'ok'; } catch (e) { return (e as StatementError).code; } };
  assert.equal(code([]), 'notext');
  assert.equal(code(['Договор аренды квартиры', 'Стороны договорились о следующем и подписали этот договор']), 'unknown');
});
test('аналитический отчёт Halyk по всем счетам', async () => {
  const s = await sample('halyk-otchet'), p = profile(), m = merge([], [s], p, 0);
  p.statements = m.infos;
  assert.deepEqual([s.bank, s.account, s.from, s.to, s.check, s.unread, s.cards], ['halyk', '4444', '2026-08-01', '2026-11-30', 'ok', 0, ['4444', '1111', '2222']]);
  // Из 38 строк не операции: 4 с бонусами и 4 погашения на ноль
  assert.equal(m.add.length, 30);
  const of = (raw: string) => { const o = m.add.find(x => x.raw === raw)!; return [o.kind, o.title, o.cat, o.own]; };
  assert.deepEqual(of('IP SAMAL A.B.').slice(2), ['food', undefined]);
  assert.deepEqual(of('TOO "OBRAZETS GRUPP KAZAHSTAN"').slice(2), ['shop', undefined]);
  assert.deepEqual(of('АО "Финансовый центр"'), ['in', 'Стипендия', 'stipend', undefined]);
  assert.deepEqual(of('Aigerim O.'), ['out', 'Перевод: Aigerim O.', 'transfer', undefined]);
  assert.deepEqual(of('Перевод на карту *5555').slice(1), ['Перевод: карта 5555', 'transfer', undefined]);
  assert.deepEqual(of('Перевод на счет : *3333').slice(1), ['Перевод на счёт', 'transfer', undefined]);
  // Имя в отчёте латиницей, владелец в шапке кириллицей
  assert.equal(of('Andrey P.')[3], 'own'); assert.equal(of('Конвертация')[3], 'own');
  assert.ok(!JSON.stringify(m.add).includes('KZ0000'));
  // Повторная загрузка ничего не добавляет, а месяц складывается без бонусов и своих переводов
  assert.deepEqual([merge(m.add, [s], p, 0).add.length, report(m.add, p, '2026-11', '2026-12-02').total], [0, 1610 + 3170 + 7500 + 20000 + 15000 + 21090]);
});
test('одна операция из отчёта и из выписки Halyk не удваивается', () => {
  const one = st('halyk', [{ amount: -1999.6, details: 'MAGNUM' }, { amount: -500, details: 'MAGNUM' }]);
  const all = st('halyk', [{ amount: -2000, details: 'MAGNUM.KSO', date: '2026-11-09' }, { amount: -700, details: 'OLGA' }], { report: { out: 2700, in: 0 } });
  for (const [a, b] of [[one, all], [all, one]]) {
    const x = merge([], [a], profile(), 0), y = merge(x.add, [b], profile({ statements: x.infos }), 0);
    assert.deepEqual([y.add.length, y.dup], [1, 1]);
    assert.deepEqual([merge([], [a, b], profile(), 0).add.length], [3]);
  }
});
