import test from 'node:test';
import assert from 'node:assert/strict';
import { fromBackup, toBackup } from '../lib/backup.ts';
import { pause } from '../lib/lock.ts';
import { known, LocalRepo, tries } from '../lib/storage.ts';
import { op, profile } from './helpers.ts';

const mem = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => { mem.set(k, v); }, removeItem: (k: string) => { mem.delete(k); }, key: (i: number) => [...mem.keys()][i] ?? null, get length() { return mem.size; } } });

test('код-пароль: без него данные не прочитать, неверный код не подходит', async () => {
  mem.clear();
  const r = new LocalRepo('7000000000'), secret = op('2026-11-01', 777, { title: 'Секретная покупка' });
  await r.saveProfile(profile()); await r.putOps([secret]);
  assert.ok(mem.get('tiyn:v1:7000000000')!.includes('Секретная покупка'));
  await r.setPin('1234');
  assert.ok(![...mem.values()].join().includes('Секретная покупка'));
  const other = new LocalRepo('7000000000');
  assert.equal(other.locked, true);
  await assert.rejects(other.load());
  await assert.rejects(other.putOps([secret]));
  assert.equal(await other.unlock('4321'), false);
  assert.equal(await other.unlock('1234'), true);
  assert.equal((await other.load())!.ops[0].title, 'Секретная покупка');
  known.name('7000000000', 'Тест');
  assert.deepEqual(known.list(), [{ phone: '7000000000', name: 'Тест', locked: true }]);
  await other.setPin(null);
  assert.equal(new LocalRepo('7000000000').locked, false);
});
test('записи идут по очереди и не теряются', async () => {
  mem.clear();
  const r = new LocalRepo('7000000001');
  r.saveProfile(profile()); r.setPin('0000');
  for (let i = 0; i < 20; i++) r.putOps([op('2026-11-01', i + 1)]);
  r.deleteOps([op('2026-11-01', 1).id]);
  assert.equal((await r.load())!.ops.length, 19);
});
test('после пяти ошибок подряд приходится ждать', () => {
  mem.clear();
  assert.deepEqual([4, 5, 6, 7, 30].map(pause), [0, 30, 60, 120, 3600]);
  for (let i = 0; i < 5; i++) tries.fail('1');
  assert.ok(tries.get('1').until > Date.now() + 20_000);
  tries.clear('1');
  assert.deepEqual(tries.get('1'), { n: 0, until: 0 });
});
test('резервная копия: всё возвращается, чужой файл не принимается', () => {
  const d = { ops: [op('2026-11-01', 500, { items: [{ name: 'Хлеб', sum: 500 }] })], profile: profile({ rules: { x: 'food' }, limits: { total: 10, cats: { food: 5 } } }) };
  assert.deepEqual(fromBackup(toBackup(d, '2026-12-01')), d);
  for (const bad of ['', '{}', '[]', '{"app":"tiyn"}', '{"app":"other","ops":[],"profile":{"name":"a"}}']) assert.equal(fromBackup(bad), null);
  const dirty = JSON.parse(toBackup(d, '')); dirty.ops.push({ id: 1 }, { ...d.ops[0], id: 'u', url: 'javascript:alert(1)' }, { ...d.ops[0], id: 'n', amount: 'много' }); dirty.profile.rules = 'строка'; dirty.profile.limits = { total: 1 };
  const clean = fromBackup(JSON.stringify(dirty))!;
  assert.deepEqual([clean.ops.length, clean.profile.rules, clean.profile.limits], [1, {}, { total: 0, cats: {} }]);
});
