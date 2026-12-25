import type { Item, Op } from './types.ts';
import { merchant, tidy } from './merchants.ts';
import { guess, ruleKey } from './categories.ts';
import { daysBetween } from './dates.ts';

export interface Receipt {
  shop: string; sum: number; date: string; time: string; items: Item[]; url: string;
  /** Строка «Итого» не прочиталась, сумма сложена из товаров */
  guess?: boolean;
}
/** Дороже чеков из магазина почти не бывает, а вот ошибки распознавания дают триллионы */
const MAX = 3_000_000;
export const emptyReceipt: Receipt = { shop: '', sum: 0, date: '', time: '', items: [], url: '' };

/** QR-код фискального чека — это ссылка на сайт ОФД. Сумма (s) и время (t) записаны прямо в ней. */
export function fromQr(text: string): Receipt | null {
  let u: URL;
  try { u = new URL(text.trim()); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const s = Number((u.searchParams.get('s') ?? '').replace(',', '.')), d = u.searchParams.get('t')?.match(/^(\d{4})-?(\d\d)-?(\d\d)T?(\d\d):?(\d\d)/);
  if (!(s > 0) || !d || Number(d[2]) > 12 || Number(d[3]) > 31) return null;
  return { ...emptyReceipt, sum: s, date: `${d[1]}-${d[2]}-${d[3]}`, time: `${d[4]}:${d[5]}`, url: u.href };
}

const MONEY = String.raw`(\d{1,3}(?:[ '’]\d{3})+|\d+)(?:\s?[.,]\s?(\d\d))?`;
const val = (a: string, b?: string) => Number(a.replace(/\D/g, '') + '.' + (b ?? '00'));
const TOTAL = /(итого?|всего|к\s*оплате|сумма\s*чека|жиыны|барлығы|жалпы|total)/i;
const NOT_ITEM = /скидк|сдач|наличн|банковск|карт[аоу]й?(?!ф)|к оплате|оплат|итог|всего|жиын|барлығы|сумма|кассир|касса|кассов|смена|фиск|адрес|www|http|спасибо|рақмет|округл|total|visa|master|kaspi|зн\s*№|операц|продажа|(?<!\p{L})(ндс|ққс|чек|бин|иин|рнм|знм|фп|тел|дата|время|qr|сату)(?!\p{L})/iu;

/** Русская модель читает латиницу похожими буквами: «Мадпит» — это Magnum. Возвращаем её только для сверки со списком мест. */
const LOOK: Record<string, string> = { М: 'M', м: 'm', а: 'a', А: 'A', д: 'g', п: 'n', П: 'n', и: 'u', т: 'm', Т: 'T', С: 'C', с: 'c', о: 'o', О: 'O', р: 'p', Р: 'P', е: 'e', Е: 'E', В: 'B', Н: 'H', у: 'y', х: 'x', Х: 'X', К: 'K', к: 'k', г: 'r', 5: 's', Ъ: 'h', ъ: 'h', З: '3', і: 'i', '1': 'l' };
const latin = (s: string) => s.replace(/[А-яЁёі15]/g, c => LOOK[c] ?? c);

/** Разбирает распознанный текст бумажного чека. Всё, что не удалось понять, человек допишет сам. */
export function fromText(raw: string, now: string): Receipt {
  // «690 ‚ 00» и «6 190,060» — обычные промахи распознавания в копейках
  const text = raw.replace(/‚/g, ',').replace(/(\d)\s*,\s*0[060]{1,2}(?!\d)/g, '$1,00').replace(/(\d) ,(\d\d)(?!\d)/g, '$1,$2');
  const lines = text.split('\n').map(l => l.replace(/[|_~*]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const r: Receipt = { ...emptyReceipt, items: [] };
  const date = text.match(/(\d\d)[.\/-](\d\d)[.\/-](20\d\d|\d\d)(?!\d)/);
  if (date && Number(date[2]) <= 12 && Number(date[1]) <= 31) {
    const d = `${date[3].length === 2 ? '20' + date[3] : date[3]}-${date[2]}-${date[1]}`;
    if (d <= now && d > String(Number(now.slice(0, 4)) - 3)) r.date = d;
  }
  const time = text.match(/(?:^|\s)([01]\d|2[0-3])[:.]([0-5]\d)(?:[:.][0-5]\d)?(?=\s|$)/m);
  if (time) r.time = `${time[1]}:${time[2]}`;

  const known = lines.slice(0, 8).map(l => merchant(l) ?? merchant(latin(l))).find(m => m?.title);
  const shop = lines.slice(0, 10).find(l => /(^|\s)(ТОО|ИП|АО|ЖШС|ЖК|TOO|IP)(\s|«|"|$)/i.test(l)) ?? lines.slice(0, 5).find(l => merchant(l)) ?? lines.find(l => /\p{L}{4}/u.test(l) && !NOT_ITEM.test(l));
  if (known) r.shop = known.title;
  else if (shop) r.shop = tidy(shop.replace(/["«»]/g, ' ').replace(/^[1ТT]?[ТT][ОOоo0]{2}\s+/i, 'ТОО '));

  let end = lines.length;
  const totals: number[] = [];
  lines.forEach((l, i) => {
    if (!TOTAL.test(l) || /ндс|ққс|скидк|позиц|кол-?во/i.test(l)) return;
    end = Math.min(end, i);
    const nums = [...(l + ' ' + (/\d/.test(l.replace(TOTAL, '')) ? '' : lines[i + 1] ?? '')).matchAll(new RegExp(MONEY, 'g'))].map(m => val(m[1], m[2]));
    totals.push(...nums.filter(n => n >= 1 && n <= MAX));
  });
  // Итог обычно напечатан дважды: в строке «Итого» и в строке оплаты. Повторившейся сумме доверяем больше, чем самой большой.
  const seen = (n: number) => [...text.matchAll(new RegExp(MONEY, 'g'))].filter(m => Math.abs(val(m[1], m[2]) - n) < 0.01).length;
  r.sum = totals.sort((a, b) => Number(seen(b) > 1) - Number(seen(a) > 1) || (a % 1 ? 1 : 0) - (b % 1 ? 1 : 0) || b - a)[0] ?? 0;

  let name = '';
  for (const l of lines.slice(0, end)) {
    if (NOT_ITEM.test(l) || l === shop) { name = ''; continue; }
    const m = l.match(new RegExp(String.raw`^(.*?)[\s=]*${MONEY}\s*(?:₸|тг|т|T|KZT)?\s*[A-ZА-Я]?$`));
    if (!m) { if (/\p{L}{3}/u.test(l)) name = l.replace(/^\d+[.)]\s*/, ''); continue; }
    const sum = val(m[2], m[3]);
    let title = m[1].replace(new RegExp(String.raw`\s*\d+(?:[.,]\d+)?\s*(?:шт|кг|дана|л)?\s*[xх*×]\s*${MONEY}.*$`, 'i'), '').replace(/^\d+[.)]?\s+/, '').replace(/[\s=.,-]+$/, '').trim();
    if (!/\p{L}{3}/u.test(title)) title = name;
    name = '';
    if (!/\p{L}{3}/u.test(title) || sum < 5 || sum > MAX || (r.sum && sum > r.sum + 1)) continue;
    r.items.push({ name: title.slice(0, 60), sum });
  }
  const all = r.items.reduce((s, x) => s + x.sum, 0);
  if (!r.sum && r.items.length && all <= MAX) { r.sum = all; r.guess = true; }
  // Позиции, которые в сумме сильно больше итога, распознаны неверно
  if (r.sum && all > r.sum * 1.3) r.items = [];
  return r;
}

/** Та же покупка уже есть среди операций: добавим к ней чек, а не создадим вторую */
export const sameOp = (ops: Op[], r: Pick<Receipt, 'sum' | 'date' | 'url'>) =>
  ops.find(o => !!r.url && o.url === r.url) ??
  ops.filter(o => o.kind === 'out' && !o.own && !o.items?.length && !o.url && Math.abs(o.amount - r.sum) < 1 && Math.abs(daysBetween(o.date, r.date)) <= 1).sort((a, b) => Math.abs(daysBetween(a.date, r.date)) - Math.abs(daysBetween(b.date, r.date)))[0] ?? null;

/** Насколько изменилась цена товара по сравнению с прошлым чеком */
export function priceChange(ops: Op[], item: Item, before: string, self?: string): { pct: number; was: number; date: string } | null {
  const k = ruleKey(item.name);
  const last = ops.filter(o => o.id !== self && o.date <= before && o.items?.some(x => ruleKey(x.name) === k)).sort((a, b) => b.date.localeCompare(a.date))[0];
  const was = last?.items!.find(x => ruleKey(x.name) === k)!.sum;
  const pct = was ? Math.round((item.sum / was - 1) * 100) : 0;
  return last && pct ? { pct, was: was!, date: last.date } : null;
}
export const receiptCat = (r: Receipt, rules: Record<string, string>) => {
  const g = guess(r.shop, rules);
  if (g.known && g.kind === 'out') return g.cat;
  const votes = r.items.map(x => guess(x.name)).filter(x => x.known && x.kind === 'out').map(x => x.cat);
  return votes.sort((a, b) => votes.filter(v => v === b).length - votes.filter(v => v === a).length)[0] ?? 'other';
};
