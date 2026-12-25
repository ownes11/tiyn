import type { Op } from './types.ts';
import { ruleFor } from './categories.ts';
import { tidy } from './merchants.ts';
import { ACTIVITIES, MANY } from './oked.ts';

/**
 * Поиск компании в открытом реестре юридических лиц. Реестр лежит рядом с сайтом в сжатом виде: отпечаток названия и номер вида деятельности.
 * Поэтому названия из выписки никуда не отправляются, и поиск работает без интернета.
 */
const FORM = String.raw`товариществ[оа] с (?:ограниченной|дополнительной) ответственностью|жауапкершілігі шектеулі серіктестігі(?:нің)?|акционерно(?:е|го) обществ[оа]|акционерлік қоғамы|общество с ограниченной ответственностью|(?:учреждени|предприяти)[ея]|кооператив|мекемесі|кәсіпорны|(?:[тt][оo]{2}|жшс|нао|гккп|кгкп|кгу|кмм|ргп|чу|уо|[аa][оo]|ақ|llp|llc|jsc|[оo]{3})`;
const LEAD = new RegExp(String.raw`^.*?(?<![\p{L}\d])(?:${FORM})(?![\p{L}\d])[\s.,:«"“'\-]*`, 'iu'), TRAIL = new RegExp(String.raw`[\s.,»"”'(\-]*(?<![\p{L}\d])(?:${FORM})[\s.»"”')]*$`, 'iu');
const LAT: Record<string, string> = { а: 'a', ә: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'e', э: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', ы: 'i', і: 'i', к: 'k', қ: 'k', л: 'l', м: 'm', н: 'n', ң: 'n', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ұ: 'u', ү: 'u', ф: 'f', х: 'h', һ: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ь: '', ю: 'iu', я: 'ia' };
// Буквы, которые в кириллице и латинице выглядят одинаково: в названиях их часто путают
const TWIN = { cyr: 'аесорхукмтнві', lat: 'aecopxykmthbi' };
const swap = (w: string, from: string, to: string) => [...w].map(c => { const i = from.indexOf(c); return i < 0 ? c : to[i]; }).join('');
const word = (w: string) => {
  const cyr = [...w].filter(c => c in LAT).length, lat = [...w].filter(c => c >= 'a' && c <= 'z').length;
  return cyr && lat ? (cyr > lat ? swap(w, TWIN.lat, TWIN.cyr) : swap(w, TWIN.cyr, TWIN.lat)) : w;
};
/** «ТОО "Рахат"», «TOO RAKHAT» и «Рахат, ТОО» дают один и тот же ключ. Без ТОО или АО в названии вернём null: искать наугад нельзя. */
export function firmKey(raw: string): string | null {
  const s = raw.toLowerCase().replace(/\s+/g, ' ').trim(), lead = s.replace(LEAD, ''), a = /[\p{L}\d]/u.test(lead) ? lead : s, b0 = a !== s ? a : s.replace(TRAIL, '');
  if (b0 === s || /^(ип|ip|ie|чп|жк|кх)[\s."«]/.test(s)) return null;
  // Всё, что после закрывающей кавычки, это уже город или номер кассы
  const quoted = s.match(/["«“](.+)["»”]/)?.[1], b = quoted ?? tidy(b0.toUpperCase()).toLowerCase();
  const k = (b.match(/[\p{L}\d]+/gu) ?? []).map(w => [...word(w)].map(c => LAT[c] ?? c).join('')).join('').replace(/kh/g, 'h').replace(/y/g, 'i').replace(/w/g, 'v').replace(/ts/g, 'c').replace(/j/g, 'zh');
  return k.length > 1 ? k : null;
}
export function hash32(s: string): number {
  let a = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) a = Math.imul(a ^ s.charCodeAt(i), 0x01000193);
  a ^= a >>> 16; a = Math.imul(a, 0x85ebca6b); a ^= a >>> 13; a = Math.imul(a, 0xc2b2ae35);
  return (a ^ (a >>> 16)) >>> 0;
}

export interface Register { date: string; keys: Uint32Array; kinds: Uint8Array }
/** Файл: «TIYN», число видов деятельности, дата, количество, затем номера и разности отсортированных отпечатков */
export function pack(rows: Map<number, number>, date: string): Uint8Array {
  const keys = [...rows.keys()].sort((a, b) => a - b), out: number[] = [...'TIYN'].map(c => c.charCodeAt(0));
  out.push(ACTIVITIES.length, ...[...date].map(c => c.charCodeAt(0)));
  for (let i = 0; i < 4; i++) out.push((keys.length >>> (i * 8)) & 255);
  for (const k of keys) out.push(rows.get(k)!);
  let prev = 0;
  for (const k of keys) { let d = k - prev; prev = k; while (d > 127) { out.push((d & 127) | 128); d = Math.floor(d / 128); } out.push(d); }
  return Uint8Array.from(out);
}
export function unpack(b: Uint8Array): Register {
  if (String.fromCharCode(...b.subarray(0, 4)) !== 'TIYN' || b[4] > ACTIVITIES.length) throw new Error('firms');
  const date = String.fromCharCode(...b.subarray(5, 15)), n = b[15] + b[16] * 256 + b[17] * 65536 + b[18] * 16777216, kinds = b.slice(19, 19 + n), keys = new Uint32Array(n);
  let at = 19 + n, prev = 0;
  for (let i = 0; i < n; i++) { let d = 0, m = 1, x: number; do { x = b[at++]; d += (x & 127) * m; m *= 128; } while (x & 128); prev += d; keys[i] = prev; }
  return { date, keys, kinds };
}
/** Номер вида деятельности, MANY или 0, если такой компании нет */
export function find(reg: Register, raw: string): number {
  const key = firmKey(raw);
  if (!key) return 0;
  const h = hash32(key);
  let a = 0, b = reg.keys.length - 1;
  while (a <= b) { const m = (a + b) >> 1, x = reg.keys[m]; if (x === h) return reg.kinds[m]; if (x < h) a = m + 1; else b = m - 1; }
  return 0;
}

export const activity = (o: Pick<Op, 'firm'>) => (o.firm && o.firm !== MANY ? ACTIVITIES[o.firm - 1] : undefined);
/** Траты в компаниях, про которые ничего не известно */
export const strangers = (ops: Op[], rules: Record<string, string>) => ops.filter(o => o.kind === 'out' && o.cat === 'other' && !o.own && !o.firm && o.stmt && o.raw && !Object.hasOwn(rules, ruleFor(o)) && firmKey(o.raw));
/** Что изменилось после поиска в реестре: категория ставится только там, где вид деятельности о ней говорит, и помечается как примерная */
export function recognize(ops: Op[], rules: Record<string, string>, reg: Register): Op[] {
  return strangers(ops, rules).flatMap(o => {
    const firm = find(reg, o.raw!);
    if (!firm) return [];
    const cat = ACTIVITIES[firm - 1]?.cat;
    return [cat ? { ...o, firm, cat, soft: true } : { ...o, firm }];
  });
}
