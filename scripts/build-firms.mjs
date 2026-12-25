// Собирает data/firms.txt: отпечатки названий компаний и вид деятельности. Запуск: npm run firms
// Источник: Государственная база данных «Юридические лица» Министерства юстиции РК в обработке OpenSanctions (kz_companies), лицензия CC BY-NC 4.0.
// Файл весит 1,4 ГБ и читается потоком. ФИО директоров и адреса пропускаются и нигде не сохраняются.
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { firmKey, hash32, pack, unpack } from '../lib/firms.ts';
import { ACTIVITIES, MANY } from '../lib/oked.ts';
import { labelOf } from './activities.mjs';

const INDEX = 'https://data.opensanctions.org/datasets/latest/kz_companies/index.json';
let input, date = new Date().toISOString().slice(0, 10);
if (process.argv[2]) input = createReadStream(process.argv[2]);
else {
  const j = await (await fetch(INDEX)).json(), file = j.resources.find(r => r.name === 'entities.ftm.json');
  date = j.updated_at.slice(0, 10);
  input = Readable.fromWeb((await fetch(file.url)).body);
}
const number = new Map(ACTIVITIES.map((a, i) => [a.label, i + 1])), seen = new Map(), votes = new Map();
const kind = notes => {
  const key = notes.join('|');
  if (!seen.has(key)) seen.set(key, number.get(notes.map(labelOf).find(Boolean)) ?? 0);
  return seen.get(key);
};
let companies = 0, named = 0;
for await (const line of createInterface({ input })) {
  if (!line.includes('"schema":"Company"')) continue;
  const p = JSON.parse(line).properties, k = kind(p.notes ?? []);
  companies++;
  if (!k) continue;
  named++;
  // У компании есть русское и казахское название, а в скобках часто второе написание
  const keys = new Set((p.name ?? []).flatMap(n => [n, n.replace(/\s*\([^)]*\)/g, '')]).map(firmKey).filter(Boolean));
  for (const key of keys) { const h = hash32(key), v = votes.get(h) ?? {}; v[k] = (v[k] ?? 0) + 1; votes.set(h, v); }
}
const rows = new Map();
let many = 0;
for (const [h, v] of votes) {
  // Одинаковые названия: верим, только если две трети компаний занимаются тем, что относится к одной категории трат
  const list = Object.entries(v).map(([k, n]) => [Number(k), n]).sort((a, b) => b[1] - a[1]), total = list.reduce((s, x) => s + x[1], 0), cat = k => ACTIVITIES[k - 1].cat || 'k' + k;
  const top = list.filter(x => cat(x[0]) === cat(list[0][0])).reduce((s, x) => s + x[1], 0);
  if (top / total >= 2 / 3) rows.set(h, list[0][0]); else { rows.set(h, MANY); many++; }
}
const bytes = pack(rows, date);
if (unpack(bytes).keys.length !== rows.size) throw new Error('Файл не читается обратно');
mkdirSync('data', { recursive: true });
writeFileSync('data/firms.txt', Buffer.from(bytes).toString('base64'));
console.log({ date, companies, named, names: rows.size, many, withCategory: [...rows.values()].filter(k => ACTIVITIES[k - 1]?.cat).length, МБ: +(bytes.length / 1048576).toFixed(2) });
