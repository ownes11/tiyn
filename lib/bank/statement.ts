/**
 * Разбор выписок Kaspi Gold и Halyk. На входе строки текста из PDF с координатами, на выходе операции.
 * Здесь нет ни сети, ни интерфейса: файл разбирается прямо в браузере.
 */
import { halykReport, isHalykReport } from './halyk-report.ts';

export interface Line { page: number; /** Координата снизу вверх, null — если её нет */ y: number | null; text: string; /** Куски строки с координатами: нужны таблицам, где текст переносится внутри ячейки */ cells?: { x: number; w: number; text: string }[] }
export interface Item { x: number; y: number; w: number; text: string }

export type OpType = 'purchase' | 'topup' | 'transfer' | 'withdraw' | 'other' | 'own' | 'loan' | 'refund' | 'salary' | 'fee';
export interface Row {
  /** YYYY-MM-DD */
  date: string;
  /** Со знаком: минус — списание */
  amount: number;
  cur: string;
  type: OpType;
  details: string;
  /** Сумма в другой валюте, например «15 USD» */
  orig?: string;
  /** Сумма без комиссии: по ней ищем пару в другом банке */
  net?: number;
  /** Последние цифры счёта, если в файле их несколько */
  account?: string;
  /** Категория, которую указал сам банк */
  bankCat?: string;
}
export type Bank = 'kaspi' | 'halyk';
export interface Statement {
  bank: Bank;
  /** Последние цифры карты или счёта */
  account: string;
  from: string;
  to: string;
  rows: Row[];
  /** Сошлась ли сумма операций с остатками в шапке: ok, diff — есть расхождение, none — остатков в файле нет */
  check: 'ok' | 'diff' | 'none';
  diff: number;
  unread: number;
  /** Владелец в том виде, как банк пишет имена в переводах: «Андрей П.». Нужен, чтобы узнать переводы самому себе */
  owner: string;
  /** Все карты и счета из файла */
  cards?: string[];
  /** Отчёт Halyk по всем счетам вместо выписки: итоги банка из шапки */
  report?: { out: number; in: number };
}
export type StatementErrorCode = 'unknown' | 'deposit' | 'notext' | 'password' | 'broken' | 'empty' | 'load';
export class StatementError extends Error {
  code: StatementErrorCode;
  constructor(code: StatementErrorCode) { super(code); this.code = code; }
}

/** Элементы страницы PDF в обычных координатах. Повёрнутый текст (водяные знаки, печати) пропускаем. */
export function toItems(items: { str?: string; transform?: number[]; width?: number }[], v: number[]): Item[] {
  return items.flatMap(it => {
    if (!it.str?.trim() || !it.transform) return [];
    const [a, b, , , e, f] = it.transform, slope = v[1] * a + v[3] * b;
    if (Math.abs(slope) > 0.01) return [];
    return [{ x: v[0] * e + v[2] * f + v[4], y: -(v[1] * e + v[3] * f + v[5]), w: it.width ?? 0, text: it.str }];
  });
}

/** Собирает строки: у текста на одной высоте один и тот же y с точностью до пары пунктов */
export function toLines(items: Item[], page: number): Line[] {
  const rows: { y: number; items: Item[] }[] = [];
  for (const it of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const last = rows.at(-1);
    if (last && Math.abs(last.y - it.y) <= 2.5) last.items.push(it);
    else rows.push({ y: it.y, items: [it] });
  }
  return rows.map(r => {
    let text = '', end = -Infinity;
    for (const it of r.items.sort((a, b) => a.x - b.x)) {
      const gap = it.x - end;
      text += (text && gap > 0.8 ? (gap > 9 ? '  ' : ' ') : '') + it.text;
      end = it.x + it.w;
    }
    return { page, y: r.y, text: clean(text), cells: r.items.map(({ x, w, text }) => ({ x, w, text: clean(text) })) };
  }).filter(l => l.text.trim());
}

const clean = (s: string) => s.replace(/[\u00a0\u202f\u2007\u2009]/g, ' ').replace(/[−–—]/g, '-').trimEnd();
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();
const iso = (d: string) => { const [a, b, c] = d.split('.'); return `${c.length === 2 ? '20' + c : c}-${b}-${a}`; };
const money = (s: string) => { const v = Number(s.replace(/[^\d,.]/g, '').replace(',', '.')); return /^\s*-/.test(s) ? -v : v; };
const cents = (n: number) => Math.round(n * 100) / 100;
const D = String.raw`\d\d\.\d\d\.(?:\d{4}|\d\d)`;

export function parseStatement(raw: Line[]): Statement {
  const lines = raw.map(l => ({ ...l, text: clean(l.text) })).filter(l => l.text.trim());
  const text = squash(lines.map(l => l.text).join('\n'));
  if (text.length < 40) throw new StatementError('notext');
  const head = squash(lines.slice(0, 60).map(l => l.text).join('\n'));
  if (isHalykReport(head)) return halykReport(lines, text);
  if (/HSBKKZKX|Народный Банк Казахстана|halykbank\.kz/i.test(head)) return halyk(lines, text);
  if (/CASPKZKA|Kaspi/i.test(head)) {
    if (/По Депозиту за период|На Депозите \d/i.test(head) && !/Kaspi Gold за период/i.test(head)) throw new StatementError('deposit');
    return kaspi(lines, text);
  }
  throw new StatementError('unknown');
}

/* ---------- Kaspi Gold: русская, казахская и английская выписка, справка с приложением ---------- */

const K_HEAD = /^\s*(Дата|Күні|Date)\s*(Сумма|Сомасы|Amount)/i;
const K_NOISE = /Kaspi\s*Bank\s*»|CASPKZKA|Приложение\s+к\s+Справке|заблокирована|ожидает\s+подтверждения|Раздел\s*«|^\s*счета\s*»|информацию об операциях|^\s*-\s+\D+$|https?:|Подлинность|^\s*\d+\s*$/i;
const K_END = /Сумма\s+заблокирована|Раздел\s*«/i;
const K_ROW = new RegExp(String.raw`^\s*(${D})\s*([+-])\s*([$€₽]?)\s*(\d[\d ]*[.,]\d\d)\s*(₸|\$|€|₽|[A-Z]{3}(?![A-Za-z]))?\s*(.*)$`);
const K_TYPES: [OpType, RegExp][] = [
  ['purchase', /^(Покупк[аи]|Purchases?|Зат сатып алу)(?=\s|$)/i],
  ['topup', /^(Пополнени[ея]|Replenishments?|Толықтыру)(?=\s|$)/i],
  ['transfer', /^(Переводы?|Transfers?|Аударым)(?=\s|$)/i],
  ['withdraw', /^(Снятие|Withdrawals?|Ақша алу)(?=\s|$)/i],
  ['other', /^(Разное|Others?|[ӘƏ]ртүрлі)(?=\s|$)/i],
];
const SIGNS: Record<string, string> = { '₸': 'KZT', $: 'USD', '€': 'EUR', '₽': 'RUB' };

/** Раскладывает строки таблицы по операциям. Перенесённый текст достаётся ближайшей дате. */
function segment<T>(lines: Line[], start: (l: Line) => T | null, noise: RegExp, end: RegExp | null, reach: number, below: boolean) {
  const out: { anchor: T; above: string[]; under: string[] }[] = [];
  const at: { i: number; page: number; y: number | null }[] = [];
  const rest: { line: Line; prev: number }[] = [];
  let closed = false;
  for (const l of lines) {
    const a = start(l);
    if (a) { closed = false; at.push({ i: out.length, page: l.page, y: l.y }); out.push({ anchor: a, above: [], under: [] }); continue; }
    if (end?.test(l.text)) closed = true;
    if (closed || noise.test(l.text)) { if (l.y === null && noise.test(l.text)) closed = true; continue; }
    rest.push({ line: l, prev: out.length - 1 });
  }
  for (const { line, prev } of rest) {
    if (line.y === null) { if (prev >= 0) out[prev].under.push(line.text); continue; }
    let best: (typeof at)[number] | undefined;
    for (const a of at) {
      if (a.page !== line.page || (below && a.y! < line.y)) continue;
      if (!best || Math.abs(a.y! - line.y) < Math.abs(best.y! - line.y)) best = a;
    }
    if (!best || Math.abs(best.y! - line.y) > reach) continue;
    (line.y > best.y! ? out[best.i].above : out[best.i].under).push(line.text);
  }
  return out;
}

function kaspi(lines: Line[], text: string): Statement {
  const begin = lines.findIndex(l => K_HEAD.test(l.text));
  if (begin < 0) throw new StatementError('empty');
  const p = text.match(new RegExp(String.raw`(?:за период с|for the period from)\s*(${D})\s*(?:по|to)\s*(${D})`, 'i')) ?? text.match(new RegExp(String.raw`(${D})\s*ж\.\s*бастап\s*(${D})\s*ж`, 'i'));
  const account = text.match(/(?:Номер карты|Карта нөмірі|Card number)\s*:?\s*\*+\s*(\d{4})/i)?.[1] ?? text.match(/(?:Номер счета|Шот нөмірі|Account number)\s*:?\s*[A-Z\d]*(\d{4})\b/i)?.[1] ?? '';

  const rows: Row[] = [];
  let unread = 0;
  const table = lines.slice(begin + 1).filter(l => !K_HEAD.test(l.text));
  for (const s of segment(table, l => l.text.match(K_ROW), K_NOISE, K_END, 16, false)) {
    const [, date, sign, pre, sum, post, rest] = s.anchor;
    let type: OpType | undefined;
    let body = squash([...s.above, rest, ...s.under].join(' '));
    let orig: string | undefined;
    body = squash(body.replace(/\(\s*([+-]?)\s*(\d[\d ]*(?:[.,]\d+)?)\s*([A-Z]{3})\s*\)/, (_, _s, v: string, c: string) => { orig = `${v.replace(/\s/g, '')} ${c}`; return ' '; }));
    const take = (t: OpType, ...parts: RegExp[]) => { if (parts.every(r => r.test(body))) { for (const r of parts) body = squash(body.replace(r, ' ')); type = t; } };
    take('own', /Перевод на свой/i, /(?:^|\s)сч[её]т(?=\s|$)/i);
    if (!type) take('own', /Поступление со/i, /своего сч[её]та/i);
    if (!type) take('loan', /Зачисление/i, /(?:^|\s)кредита(?=\s|$)/i);
    if (!type) {
      const inRest = squash(rest.replace(/\(\s*[+-]?\s*\d[\d ]*(?:[.,]\d+)?\s*[A-Z]{3}\s*\)/, ' '));
      const hit = K_TYPES.find(([, re]) => re.test(inRest));
      if (hit) {
        type = hit[0];
        const word = inRest.match(hit[1])![0];
        body = squash(body.replace(word, ' '));
      } else { type = 'other'; }
    }
    const v = Number(sum.replace(/\s/g, '').replace(',', '.'));
    if (!Number.isFinite(v)) { unread++; continue; }
    if (!v) continue;
    const cur = SIGNS[pre || post || '₸'] ?? post ?? 'KZT';
    if (type === 'purchase' && sign === '+') type = 'refund';
    if (/^Комиссия|^Commission/i.test(body)) type = 'fee';
    rows.push({ date: iso(date), amount: sign === '-' ? -v : v, cur, type, details: body, orig });
  }
  const from = p ? iso(p[1]) : '', to = p ? iso(p[2]) : '';

  // Остатки на начало и конец периода печатаются в кратком содержании
  const saldo: [string, number][] = [];
  const header = squash(lines.slice(0, begin).map(l => l.text).join('\n'));
  for (const re of [
    new RegExp(String.raw`(?:Доступно на|Card balance)\s*(${D.replace('(?:\\d{4}|\\d\\d)', '\\d\\d')})\s*:?\s*([+-]?)\s*[₸$€]?\s*(\d[\d ]*,\d\d)`, 'gi'),
    new RegExp(String.raw`(\d\d\.\d\d\.\d\d)\s*ж\.\s*қолжетімді\s*:?\s*([+-]?)\s*[₸$€]?\s*(\d[\d ]*,\d\d)`, 'gi'),
  ]) for (const m of header.matchAll(re)) saldo.push([iso(m[1]), money(m[2] + m[3])]);
  const open = saldo.find(x => x[0] === from)?.[1], close = saldo.findLast(x => x[0] === to)?.[1];
  return done('kaspi', account, from, to, rows, open, close, unread, short(
    text.match(/(?:по |statement |бойынша)?.{0,80}?([А-ЯЁӘІҢҒҮҰҚӨҺA-Z][\p{L}-]+)\s*(?:Номер карты|Карта нөмірі|Card number)/u)?.[1],
    text.match(/(?:Номер карты|Карта нөмірі|Card number)\s*:?\s*\*+\s*\d{4}\s*(?:Валюта \S+ \S+ )?([\p{L}-]+)[\p{L}\s-]{0,40}?(?:Номер счета|Шот нөмірі|Account number)/u)?.[1]));
}
const short = (last?: string, first?: string) => (last && first ? `${first} ${last[0]}.`.toLowerCase() : '');

/* ---------- Halyk ---------- */

const N = String.raw`-?\s?\d{1,3}(?:\s\d{3})*,\d\d`;
const H_ROW = new RegExp(String.raw`^\s*(\d\d\.\d\d\.\d{4})\s+(\d\d\.\d\d\.\d{4})(?:\s+(.*))?$`);
const H_NUMS = new RegExp(String.raw`(?:^|\s)(${N})\s+(?:([A-Z]{3})\s+)?(${N})\s+(${N})\s+(${N})(?:\s+((?:KZ[\dA-Z]{8,}|\d[\d*]{7,})))?`);
const H_NOISE = /^\s*(Дата|проведения|обработки|операции|Описание операции|Сумма|Валюта|Приход в|Расход в|валюте счета|Комиссия)(\s|$)|карточки\/счета|Выписка по счету|Место печати|Выписка действительна|^\s*\d+\s*$/i;

const H_TYPES: [OpType, RegExp][] = [
  ['refund', /возврат|отмена/i],
  ['purchase', /^Операция оплаты у коммерсанта/i],
  ['own', /Перевод на депозит|Зачисление с депозита|Автоконвертация|между своими/i],
  ['fee', /комисси|Regular Charge/i],
  ['withdraw', /Снятие|(^|\s)ATM(\s|$)|выдача налич/i],
  ['salary', /зар(аботн|плат)|стипенд|пенси|пособи/i],
  ['loan', /(выдача|зачисление|предоставление).*(кредит|займ)/i],
  ['transfer', /перевод на|перевод с|(^|\s)перевод(\s|$)/i],
  ['topup', /поступление|пополнение|зачисление/i],
];

function halyk(lines: Line[], text: string): Statement {
  const p = text.match(new RegExp(String.raw`Период выписки\s*:?\s*с?\s*(${D})\s*(?:по|-)\s*(${D})`, 'i'));
  const accounts = new Map([...text.matchAll(/Номер счета ([A-Z]{3})\s*:\s*(KZ[\dA-Z]+)/g)].map(m => [m[2], m[1]]));
  const mainCur = text.match(/Валюта счета\s*:\s*([A-Z]{3})/)?.[1] ?? (accounts.size === 1 ? [...accounts.values()][0] : 'KZT');
  const account = text.match(/\d{4,6}\*+(\d{4})/)?.[1] ?? text.match(/Номер счета[^:]*:\s*KZ[\dA-Z]*?(\d{4})(?=\s|$)/)?.[1] ?? '';

  const rows: Row[] = [];
  let unread = 0;
  for (const s of segment(lines, l => l.text.match(H_ROW), H_NOISE, null, 75, true)) {
    const body = squash([s.anchor[3] ?? '', ...s.under].join(' '));
    const m = body.match(H_NUMS);
    if (!m) { unread++; continue; }
    const after = body.slice(m.index! + m[0].length);
    const curMark = after.match(/\(([A-Z]{3})\)/)?.[1];
    const details = squash(body.slice(0, m.index) + ' ' + after.replace(/\(([A-Z]{3})\)/, ' '));
    const opSum = money(m[1]), opCur = m[2], income = money(m[3]), expense = money(m[4]), fee = money(m[5]);
    const cur = curMark ?? accounts.get(m[6] ?? '') ?? (accounts.size > 1 && opCur && [...accounts.values()].includes(opCur) ? opCur : mainCur);
    const date = iso(s.anchor[1]);
    let type: OpType = H_TYPES.find(([, re]) => re.test(details))?.[0] ?? 'other';
    let amount = cents(income - Math.abs(expense));
    const title = squash(details.replace(/^Операция оплаты у коммерсанта/i, ''));
    if (type === 'purchase' && amount > 0) type = 'refund';
    if (type === 'transfer' && amount > 0) type = 'topup';
    let hidden = 0;
    if (opCur === cur && amount < 0 && opSum < 0 && amount < opSum) { hidden = cents(opSum - amount); amount = opSum; }
    const orig = opCur && opCur !== cur && opSum ? `${Math.abs(opSum)} ${opCur}` : undefined;
    if (amount) rows.push({ date, amount, cur, type, details: title, orig });
    const allFee = cents(Math.abs(fee) + hidden);
    if (allFee) rows.push({ date, amount: -allFee, cur, type: 'fee', details: amount ? `Комиссия: ${title}` : title });
  }
  const from = p ? iso(p[1]) : '', to = p ? iso(p[2]) : '';
  const saldo = (label: string) => text.match(new RegExp(String.raw`${label} остаток\s*:?\s*((?:${N}\s*(?:[A-Z]{3}\s*;?)?\s*)+)`, 'i'))?.[1];
  const read = (s: string | undefined) => {
    if (!s) return undefined;
    const by = new Map([...s.matchAll(new RegExp(`(${N})\\s*([A-Z]{3})`, 'g'))].map(m => [m[2], money(m[1])]));
    return by.size ? by.get('KZT') : money(s);
  };
  return done('halyk', account, from, to, rows, read(saldo('Входящий')), read(saldo('Исходящий')), unread, short(...((text.match(/ФИО\s*:\s*([\p{L}-]+) ([\p{L}-]+)/u) ?? []).slice(1) as [string, string])));
}

function done(bank: Bank, account: string, from: string, to: string, rows: Row[], open: number | undefined, close: number | undefined, unread: number, owner: string): Statement {
  if (!rows.length && !unread) throw new StatementError('empty');
  const dates = rows.map(r => r.date).sort();
  let check: Statement['check'] = 'none', diff = 0;
  if (open !== undefined && close !== undefined) {
    diff = cents(close - open - rows.reduce((s, r) => s + (r.cur === 'KZT' ? r.amount : 0), 0));
    const foreign = rows.filter(r => r.cur !== 'KZT');
    // Kaspi считает остаток в тенге, а строку в валюте печатает без курса: курс находим из расхождения
    if (bank === 'kaspi' && foreign.length && new Set(foreign.map(r => r.cur)).size === 1) {
      const f = foreign.reduce((s, r) => s + r.amount, 0), rate = f ? diff / f : 0;
      if (rate > 1 && rate < 1500) {
        for (const r of foreign) { r.orig = `${Math.abs(r.amount)} ${r.cur}`; r.amount = cents(r.amount * rate); r.cur = 'KZT'; }
        diff = 0;
      }
    }
    check = Math.abs(diff) < 1 ? 'ok' : 'diff';
  }
  return { bank, account, from: from || dates[0], to: to || dates.at(-1)!, rows, check, diff, unread, owner };
}
