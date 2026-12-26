import type { Row, Statement } from './statement.ts';
import type { Kind, Own } from '../types.ts';
import { byWords, merchant, tidy } from '../merchants.ts';
import { guess } from '../categories.ts';

export interface Described { title: string; kind: Kind; cat: string; own?: Own }

const PERSON = /^((?:[\p{L}'-]+ )*[\p{Lu}][\p{L}'-]*) ([\p{Lu}])\.?(?:,\s*(.+))?$/u;
const proper = (s: string) => s.split(' ').map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(' ');
/** «АНДРЕЙ Д., Halyk Bank» → «Андрей Д.» */
export function person(details: string): string | null {
  const m = details.match(PERSON);
  return m && !/^(ИП|ТОО|АО|IP|TOO)\s/i.test(details) ? `${proper(m[1])} ${m[2]}.` : null;
}
/** Перевод через карту или счёт, без имени человека: может оказаться переводом самому себе */
export const bankish = (raw: string) => /карт|сч[её]т|шот|card|account|bank|банк|kaspi|каспи|halyk|халык|p2p|поступление перевода/i.test(raw);

/** Что это за операция человеческими словами и нужно ли её считать тратой */
export function describe(r: Row, s: Pick<Statement, 'owner'>): Described {
  const d = r.details.replace(/^(Покупка|Purchase|Возврат( покупки)?|Refund)[:\s]+/i, '').trim();
  const out = r.amount < 0, kind: Kind = out ? 'out' : 'in';
  const own = (title: string, why: Own = 'own'): Described => ({ title, kind, cat: out ? 'transfer' : 'other-in', own: why });

  if (r.type === 'fee') return { title: /обслуживан|regular charge/i.test(d) ? 'Обслуживание карты' : /перевод/i.test(d) ? 'Комиссия за перевод' : 'Комиссия банка', kind, cat: out ? 'fee' : 'refund' };
  if (/депозит|deposit/i.test(d) && r.type !== 'purchase') return own(out ? 'Перевод на депозит' : 'Снятие с депозита');
  if (/остаток ваших денег после погашения/i.test(d)) return own('Остаток после погашения кредита');
  if (!out && (r.type === 'loan' || /^кредит|кредит наличными|loan/i.test(d))) return own('Получен кредит', 'loan');
  if (out && /(оплата|погашение|платеж|платёж).*(кредит|рассроч|займ|kaspi red)|kaspi red/i.test(d)) return { title: tidy(d), kind, cat: 'loan' };
  if (r.type === 'own') return own(/конвертац/i.test(d) ? 'Обмен валюты' : 'Перевод между своими счетами');
  if (!out && r.type === 'topup' && /банкомат|(^|\s)atm(\s|$)|терминал/i.test(d)) return own('Внесение наличных', 'cashin');
  if (r.type === 'withdraw') return { title: 'Снятие наличных', kind, cat: 'withdraw' };
  if (r.type === 'salary') return /стипенд|финансовый центр/i.test(d) ? { title: 'Стипендия', kind: 'in', cat: 'stipend' } : /пенси|пособи/i.test(d) ? { title: 'Пособие', kind: 'in', cat: 'other-in' } : { title: 'Зарплата', kind: 'in', cat: 'salary' };
  if (r.type === 'refund') return { title: merchant(d)?.title ?? tidy(d), kind, cat: 'refund' };

  if (r.type === 'transfer' || r.type === 'topup') {
    const who = person(d), cat = out ? 'transfer' : 'people-in';
    if (who && who.toLowerCase() === s.owner) return own('Перевод между своими счетами');
    if (who) return { title: 'Перевод: ' + who, kind, cat };
    if (!out && /карты другого банка|card (of|in) (an)?other bank|басқа банктің картасынан/i.test(d)) return own('Пополнение с карты другого банка');
    const by = d.match(/(?:по номеру сч[её]та|by account number|шот нөмірі бойынша)\s+(.+)/i)?.[1];
    if (by) return { title: tidy(by), kind, cat: out ? guess(by).cat : /зар(аботн|плат)/i.test(by) ? 'salary' : 'other-in' };
    const card = d.match(/карту\s+(?:(.+?)\s*(?:Bank|Банк)?)??\*+(\d{4})/i);
    if (card) return { title: `Перевод: карта ${card[1] ? card[1] + ' ' : ''}${card[2]}`, kind, cat };
    if (/^Перевод на сч[её]т(?=[\s:*]|$)/i.test(d)) return { title: 'Перевод на счёт', kind, cat };
    return { title: tidy(d) || (out ? 'Перевод' : 'Пополнение'), kind, cat };
  }
  const m = merchant(d);
  if (out) return { title: m?.title ?? (tidy(d) || 'Покупка'), kind, cat: m?.cat ?? (r.bankCat === 'cafe' && byWords(d) === 'rest' ? 'rest' : r.bankCat) ?? guess(tidy(d)).cat };
  return { title: m?.title ?? (tidy(d) || 'Поступление'), kind, cat: 'other-in' };
}
