import { guess } from './categories.ts';
import type { Kind } from './types.ts';
import { spoken } from './spoken.ts';

export interface Draft { title: string; amount: number; kind: Kind; cat: string }

const AMOUNT = /(\d{1,3}(?:[ \u00a0]\d{3})+(?!\d)|\d+(?:[.,]\d+)?)\s*(тысячи|тысяча|тысяч|тысячу|тыс\.?|тыщ[аи]?|мың|к(?![\p{L}])|k(?![\p{L}]))?\s*(тенге|теңге|тг\.?(?![\p{L}])|₸)?/giu;

const clean = (s: string) => {
  const t = s.replace(/^[\s,.;:–—-]+|[\s,.;:–—-]+$/g, '').replace(/^(и|за|на)\s+/i, '').replace(/\s+(за|на|по|и)$/i, '').replace(/\s+/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** «такси 1500 и шаурма 1200» → две записи. Работает по правилам, без ИИ. */
export function parseQuick(text: string, rules: Record<string, string> = {}): Draft[] {
  const out: Draft[] = [];
  let carry = '';
  text = spoken(text);
  // Запятая между цифрами («1,5 тысячи») не разделяет записи
  for (const part of text.split(/\n|;|,(?!\d)|\s+(?:и|және|мен)\s+/i)) {
    const seg = part.trim();
    if (!seg) continue;
    const found: { start: number; end: number; value: number }[] = [];
    for (const m of seg.matchAll(AMOUNT)) {
      const raw = Number(m[1].replace(/[ \u00a0]/g, '').replace(',', '.'));
      const value = Math.round(m[2] ? raw * 1000 : raw);
      // Маленькие числа без «тг» и «тысяч» считаем частью названия: «вода 2 литра 400»
      if (!m[2] && !m[3] && value < 50) continue;
      if (value > 0 && value <= 999_999_999) found.push({ start: m.index, end: m.index + m[0].length, value });
    }
    if (!found.length) { carry = carry ? carry + ' и ' + seg : seg; continue; }
    const numberFirst = !clean(seg.slice(0, found[0].start)) && !carry;
    found.forEach((f, i) => {
      const raw = numberFirst
        ? seg.slice(f.end, found[i + 1]?.start ?? seg.length)
        : seg.slice(i ? found[i - 1].end : 0, f.start) + (i === found.length - 1 ? ' ' + seg.slice(f.end) : '');
      const title = clean((carry ? carry + ' и ' : '') + raw) || 'Без названия';
      carry = '';
      const g = guess(title, rules);
      out.push({ title: title.slice(0, 60), amount: f.value, kind: g.kind, cat: g.cat });
    });
  }
  return out;
}

/** Калькулятор: «1200+300−50», слева направо */
export function calc(e: string) {
  const parts = e.match(/[+−]?\d+/g) ?? ['0'];
  return Math.max(0, parts.reduce((s, t) => (t[0] === '−' ? s - Number(t.slice(1)) : s + Number(t.replace('+', ''))), 0));
}
export function press(e: string, key: string) {
  if (key === 'C') return '0';
  if (key === '⌫') return e.length > 1 ? e.slice(0, -1) : '0';
  if (key === '=') return String(calc(e));
  if (key === '+' || key === '−') return /\d$/.test(e) ? e + key : e;
  const last = e.match(/\d*$/)![0];
  if (last === '0') return key === '000' ? e : e.slice(0, -1) + key;
  if (last === '' && key === '000') return e;
  return (last + key).length > 9 ? e : e + key;
}
