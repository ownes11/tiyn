import type { Op, Profile, Source, StatementInfo } from './types.ts';
import type { Statement } from './bank/statement.ts';
import { bankish, describe } from './bank/describe.ts';
import { ruleFor, ruleKey } from './categories.ts';
import { fullOf, partsOf } from './split.ts';
import { addDays, daysBetween, daysIn, monthOf } from './dates.ts';

/** Правило «это перевод самому себе» хранится рядом с правилами категорий */
export const OWN_RULE = '@own';

/** Короткий отпечаток строки (два 32-битных FNV): одна и та же операция всегда получает один и тот же id */
function hash(s: string) {
  let a = 0x811c9dc5, b = 0x1000193;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 13); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
/** Отчёт Halyk по всем счетам называет те же операции иначе, чем выписка по карте, поэтому его видно по номеру */
const REPORT = '-report';
const fromReport = (o: Op) => !!o.stmt?.endsWith(REPORT);
export const statementId = (s: Statement) => `${s.bank}-${s.account}-${s.from}-${s.to}${s.report ? REPORT : ''}`;

/** Валюты, для которых нужен курс: в выписке сумма не в тенге */
export const foreignOf = (list: Statement[]) => [...new Set(list.flatMap(s => s.rows.filter(r => r.cur !== 'KZT').map(r => r.cur)))];

export function toOps(s: Statement, rates: Record<string, number> = {}): Op[] {
  const seen = new Map<string, number>(), stmt = statementId(s);
  return s.rows.flatMap((r, i) => {
    const rate = r.cur === 'KZT' ? 1 : rates[r.cur];
    if (!rate) return [];
    // Курс может поменяться, поэтому отпечаток берём от суммы в исходной валюте
    const key = [s.bank, r.account ?? s.account, r.date, r.orig ? (r.amount < 0 ? '-' : '+') + r.orig : r.amount, r.cur === 'KZT' ? '' : r.cur, r.details.toLowerCase()].join('|');
    const n = seen.get(key) ?? 0;
    seen.set(key, n + 1);
    const d = describe(r, s);
    return [{
      id: `${s.bank}-${hash(key)}${n ? '-' + n : ''}`, kind: d.kind, title: d.title.slice(0, 60), amount: Math.round(Math.abs(r.amount) * rate * 100) / 100, cat: d.cat, source: s.bank as Source,
      date: r.date, note: '', excluded: false, createdAt: Date.parse(r.date) + s.rows.length - i, own: d.own, stmt, raw: r.details,
      orig: r.orig ?? (r.cur !== 'KZT' ? `${Math.abs(r.amount)} ${r.cur}` : undefined),
    } satisfies Op];
  });
}

export interface Merge {
  add: Op[]; update: Op[]; remove: string[]; infos: StatementInfo[];
  /** Уже были загружены раньше */
  dup: number;
  /** Удалены человеком, поэтому не возвращаем */
  gone: number;
  /** Сколько ручных записей и чеков совпало с выпиской */
  joined: number;
}

const DEFAULT = new Set(['transfer', 'people-in', 'other', 'other-in']);
const free = (o: Op) => !o.excluded && DEFAULT.has(o.cat);

/** Складывает выписки с тем, что уже есть: без дублей и без переводов между своими счетами */
export function merge(existing: Op[], list: Statement[], profile: Pick<Profile, 'rules' | 'removed' | 'rates' | 'statements'>, at = Date.now()): Merge {
  const demo = existing.filter(o => o.demo), old = existing.filter(o => !o.demo);
  const known = new Set(old.map(o => o.id)), removed = new Set(profile.removed);
  const accounts = new Set([...profile.statements, ...list].flatMap(s => [s.account, ...(s.cards ?? [])]).filter(Boolean));
  const infos: StatementInfo[] = [], add: Op[] = [], update = new Map<string, Op>(), remove = demo.map(o => o.id);
  let dup = 0, gone = 0, joined = 0;

  // Одна операция из отчёта и из выписки: сумма в отчёте округлена, дата может отличаться на день-два
  const paired = new Set<string>(), stored = old.filter(o => o.stmt && !o.part && o.source === 'halyk');
  const twin = (o: Op) => {
    if (o.source !== 'halyk') return false;
    const t = [...stored, ...add].filter(x => x.source === 'halyk' && fromReport(x) !== fromReport(o) && !paired.has(x.id) && x.kind === o.kind && Math.abs(fullOf(x) - o.amount) <= 0.5 && Math.abs(daysBetween(x.date, o.date)) <= 2)
      .sort((a, b) => Math.abs(daysBetween(a.date, o.date)) - Math.abs(daysBetween(b.date, o.date)))[0];
    if (t) paired.add(t.id);
    return !!t;
  };

  for (const s of list) {
    const ops = toOps(s, profile.rates);
    for (const o of ops) {
      if (known.has(o.id)) { dup++; continue; }
      if (removed.has(o.id)) { gone++; continue; }
      if (twin(o)) { dup++; continue; }
      known.add(o.id);
      const card = o.title.match(/^Перевод: карта (?:.* )?(\d{4})$/)?.[1];
      if (card && accounts.has(card)) o.own = 'own';
      const rules = profile.rules, k = ruleFor(o), rule = Object.hasOwn(rules, k) ? rules[k] : undefined;
      if (rule === OWN_RULE) o.own = 'own';
      else if (rule) { o.cat = rule; if (o.own === 'own') o.own = undefined; }
      add.push(o);
    }
    infos.push({ id: statementId(s), bank: s.bank, account: s.account, from: s.from, to: s.to, count: ops.length, at, check: s.check, ...(s.cards ? { cards: s.cards } : {}) });
  }

  // Ручная запись или чек о той же покупке: оставляем одну операцию, дописанное человеком сохраняем
  const manual = old.filter(o => !o.stmt && !o.own && !o.part), used = new Set<string>();
  for (const o of add) {
    if (o.own) continue;
    const m = manual.find(x => !used.has(x.id) && x.kind === o.kind && (x.source === o.source || x.items || x.url) && Math.abs(fullOf(x) - o.amount) < 1 && Math.abs(daysBetween(x.date, o.date)) <= 1);
    if (!m) continue;
    used.add(m.id); remove.push(m.id); joined++;
    Object.assign(o, { title: m.title, note: m.note, excluded: m.excluded, items: m.items, url: m.url, cat: m.cat === 'other' || m.cat === 'other-in' ? o.cat : m.cat });
    // Запись уже разделили на части: они переходят к операции из выписки
    const parts = partsOf(old, m.id);
    if (parts.length) { o.full = o.amount; for (const p of parts) { o.amount = Math.round((o.amount - p.amount) * 100) / 100; update.set(p.id, { ...p, part: o.id, date: o.date, source: o.source, stmt: o.stmt }); } }
  }

  const fresh = new Set(add);
  const mark = (o: Op, own: Op['own']) => { if (fresh.has(o)) o.own = own; else update.set(o.id, { ...o, own }); for (const p of partsOf(old, o.id)) update.set(p.id, { ...p, own }); };
  const all = [...old.filter(o => !used.has(o.id) && o.stmt && !o.part), ...add];

  // Деньги ушли из одного банка и пришли в другой: это один и тот же перевод самому себе
  const taken = new Set<string>();
  const ins = all.filter(o => o.kind === 'in' && (o.own === 'own' || (!o.own && free(o)))).sort((a, b) => a.date.localeCompare(b.date));
  const outs = all.filter(o => o.kind === 'out' && (o.own === 'own' || (!o.own && (free(o) || bankish(o.raw ?? ''))))).sort((a, b) => a.date.localeCompare(b.date));
  for (const i of ins) {
    if (/депозит/i.test(i.raw ?? '')) continue;
    const pair = outs.filter(o => !taken.has(o.id) && o.source !== i.source && Math.abs(fullOf(o) - i.amount) < 1 && !/депозит/i.test(o.raw ?? '') && (bankish(o.raw ?? '') || bankish(i.raw ?? '') || o.own === 'own' || i.own === 'own'))
      .map(o => ({ o, d: daysBetween(o.date, i.date) })).filter(x => x.d >= -1 && x.d <= 3).sort((a, b) => Math.abs(a.d) - Math.abs(b.d))[0]?.o;
    if (!pair) continue;
    taken.add(pair.id);
    if (!i.own) mark(i, 'own');
    if (!pair.own) mark(pair, 'own');
  }

  // Покупка и её полный возврат гасят друг друга
  for (const r of add.filter(o => o.cat === 'refund' && !o.own)) {
    const buy = all.filter(o => o.kind === 'out' && !o.own && !update.has(o.id) && o.source === r.source && Math.abs(fullOf(o) - r.amount) < 1 && ruleKey(o.title) === ruleKey(r.title) && o.date <= r.date && o.date >= addDays(r.date, -60)).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (buy) { mark(buy, 'refund'); r.own = 'refund'; }
  }
  return { add, update: [...update.values()], remove, infos, dup, gone, joined };
}

export interface Cover { from: string | null; to: string | null; days: number; full: boolean }
/** Какая часть месяца покрыта выписками банка */
export function coverage(list: StatementInfo[], bank: string, m: string, now: string): Cover {
  const end = m === monthOf(now) ? Number(now.slice(8)) : daysIn(m), have: number[] = [];
  for (let d = 1; d <= end; d++) { const x = `${m}-${String(d).padStart(2, '0')}`; if (list.some(s => s.bank === bank && s.from <= x && x <= s.to)) have.push(d); }
  const day = (d: number) => `${m}-${String(d).padStart(2, '0')}`;
  return { from: have.length ? day(have[0]) : null, to: have.length ? day(have.at(-1)!) : null, days: have.length, full: have.length === end };
}

/** Удаление выписки: операции, которые есть и в другой загруженной выписке того же счёта, остаются */
export function dropStatement(ops: Op[], list: StatementInfo[], id: string): { remove: string[]; update: Op[] } {
  const mine = ops.filter(o => o.stmt === id), me = list.find(s => s.id === id), rest = list.filter(s => s.id !== id && s.bank === me?.bank && s.account === me?.account);
  const remove: string[] = [], update: Op[] = [];
  for (const o of mine) { const other = rest.find(s => s.from <= o.date && o.date <= s.to); if (other) update.push({ ...o, stmt: other.id }); else remove.push(o.id); }
  return { remove, update };
}
