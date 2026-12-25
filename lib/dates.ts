import { getLang } from './i18n.ts';

const RU = {
  months: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  gen: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  short: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'],
  days: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  today: 'Сегодня', yesterday: 'Вчера',
};
const KZ: typeof RU = {
  months: ['Қаңтар', 'Ақпан', 'Наурыз', 'Сәуір', 'Мамыр', 'Маусым', 'Шілде', 'Тамыз', 'Қыркүйек', 'Қазан', 'Қараша', 'Желтоқсан'],
  gen: ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'],
  short: ['Қаң', 'Ақп', 'Нау', 'Сәу', 'Мам', 'Мау', 'Шіл', 'Там', 'Қыр', 'Қаз', 'Қар', 'Жел'],
  days: ['Жс', 'Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сб'],
  today: 'Бүгін', yesterday: 'Кеше',
};
const L = () => (getLang() === 'kk' ? KZ : RU);

const p2 = (n: number) => String(n).padStart(2, '0');
export const iso = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const today = () => iso(new Date());
/** Полдень, чтобы перевод часов не сдвигал дату */
export const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
export const addDays = (s: string, n: number) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const monthOf = (s: string) => s.slice(0, 7);
export const addMonths = (m: string, n: number) => {
  const [y, mm] = m.split('-').map(Number);
  const d = new Date(y, mm - 1 + n, 1, 12);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
};
export const daysIn = (m: string) => {
  const [y, mm] = m.split('-').map(Number);
  return new Date(y, mm, 0).getDate();
};
export const lastDay = (m: string) => `${m}-${daysIn(m)}`;
const mi = (s: string) => Number(s.slice(5, 7)) - 1;
export const monthName = (m: string) => L().months[mi(m)];
export const monthGen = (m: string) => L().gen[mi(m)];
export const monthShort = (m: string) => L().short[mi(m)];
export const monthLabel = (m: string) => `${monthName(m)} ${m.slice(0, 4)}`;
export const weekday = (s: string) => L().days[parse(s).getDay()];
export const weekdayName = (i: number) => L().days[i];
export const dayMonth = (s: string) => `${Number(s.slice(8))} ${monthGen(s)}`;
export function dayLabel(s: string, now: string) {
  const base = dayMonth(s) + (s.slice(0, 4) !== now.slice(0, 4) ? ' ' + s.slice(0, 4) : '');
  if (s === now) return L().today + ', ' + base;
  if (s === addDays(now, -1)) return L().yesterday + ', ' + base;
  return base;
}
export function dayShort(s: string, now: string) {
  if (s === now) return L().today.toLowerCase();
  if (s === addDays(now, -1)) return L().yesterday.toLowerCase();
  return dayMonth(s);
}
/** «1–30 ноября» или «28 октября – 3 ноября» */
export const span = (a: string, b: string) => (a === b ? dayMonth(a) : monthOf(a) === monthOf(b) ? `${Number(a.slice(8))}–${dayMonth(b)}` : `${dayMonth(a)}${a.slice(0, 4) !== b.slice(0, 4) ? ' ' + a.slice(0, 4) : ''} – ${dayMonth(b)}${a.slice(0, 4) !== b.slice(0, 4) ? ' ' + b.slice(0, 4) : ''}`);
/** Понедельник недели, в которую входит дата */
export const weekStart = (s: string) => addDays(s, -((parse(s).getDay() + 6) % 7));
