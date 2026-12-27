import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { KK } from '../lib/kk.ts';
import { IN, OUT, SOURCES } from '../lib/categories.ts';
import { QUESTIONS } from '../lib/answers.ts';
import { RELATIVES } from '../lib/section.ts';
import { TOPICS } from '../lib/topics.ts';
import { ALERT_KINDS } from '../lib/alerts.ts';

const files = [...['components', 'components/screens'].flatMap(d => readdirSync(d).filter(f => f.endsWith('.tsx')).map(f => `${d}/${f}`)), 'lib/alerts.ts', 'lib/answers.ts', 'lib/report.ts', 'lib/insights.ts', 'lib/export.ts', 'lib/recap.ts', 'lib/lens.ts', 'lib/free.ts'];
const RU = /[А-Яа-яЁё]/;
/** Обычные строки кода с русским текстом. Не переводятся только имена языков и служебные куски. */
const SKIP = new Set(['РУС', 'ҚАЗ', 'Перевод: ', 'Сәлем,']);

test('у каждой строки интерфейса есть казахский перевод', () => {
  const missing: string[] = [];
  for (const f of files) {
    const s = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\/\^[^\n]*?\/[a-z]*(?=[,.)])/g, '');
    // t('…') и списки строк; из plural() в казахском нужна только первая форма
    const forms = new Set([...s.matchAll(/plural\([^']*'[^']+', '([^']+)', '([^']+)'\)/g)].flatMap(m => [m[1], m[2]])), first = new Set([...s.matchAll(/plural\([^']*'([^']+)'/g)].map(m => m[1]));
    for (const m of s.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) if (RU.test(m[1]) && !/[{}]\s*\(|=>|\btitle\b|\)\)|\.test\(|^ /.test(m[1]) && !SKIP.has(m[1]) && !(forms.has(m[1]) && !first.has(m[1])) && !Object.hasOwn(KK, m[1])) missing.push(`${f}: ${m[1]}`);
    // Русский текст прямо в разметке, мимо t()
    for (const m of s.matchAll(/>([^<>{}'`]*[А-Яа-яЁё][^<>{}'`]*)</g)) if (!SKIP.has(m[1].trim())) missing.push(`${f}: разметка: ${m[1]}`);
  }
  for (const x of [...OUT, ...IN]) if (!KK[x.name]) missing.push(x.name);
  for (const x of [...Object.values(SOURCES).filter(x => RU.test(x)), ...QUESTIONS.map(q => q.q), ...RELATIVES.map(r => r[1]), ...TOPICS.map(x => x.name), ...ALERT_KINDS.flatMap(a => [a[1], a[2]])]) if (!KK[x]) missing.push(x);
  assert.deepEqual(missing, []);
});
test('подстановки {0}, {1} в переводе те же, что в русском тексте', () => {
  const marks = (s: string) => [...s.matchAll(/\{\d\}/g)].map(m => m[0]).sort().join();
  for (const [ru, kk] of Object.entries(KK)) assert.equal(marks(kk), marks(ru), ru);
});
