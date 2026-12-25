export const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
export const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const MONTHS_SHORT = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const DAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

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
export const monthLabel = (m: string) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;
export const weekday = (s: string) => DAYS_SHORT[parse(s).getDay()];
export const dayMonth = (s: string) => `${Number(s.slice(8))} ${MONTHS_GEN[Number(s.slice(5, 7)) - 1]}`;
export function dayLabel(s: string, now: string) {
  const base = dayMonth(s) + (s.slice(0, 4) !== now.slice(0, 4) ? ' ' + s.slice(0, 4) : '');
  if (s === now) return 'Сегодня, ' + base;
  if (s === addDays(now, -1)) return 'Вчера, ' + base;
  return base;
}
export function dayShort(s: string, now: string) {
  if (s === now) return 'сегодня';
  if (s === addDays(now, -1)) return 'вчера';
  return dayMonth(s);
}
/** Понедельник недели, в которую входит дата */
export const weekStart = (s: string) => addDays(s, -((parse(s).getDay() + 6) % 7));
