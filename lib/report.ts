import type { Op, Profile, Source } from './types.ts';
import { cat, isDebt, personOf, SOURCES } from './categories.ts';
import { addMonths, dayMonth, daysIn, monthGen, monthLabel, monthName, monthOf, parse, weekdayName } from './dates.ts';
import { byCat, byKey, bySource, cashLeft, counted, delta, groupTitles, inMonth, sum, type Group } from './stats.ts';
import { coverage, type Cover } from './import.ts';
import { plural, tenge } from './format.ts';
import { tips, unusual, type Odd, type Tip } from './insights.ts';
import { clarity, isPerson, type Clarity } from './review.ts';
import { t } from './i18n.ts';

export interface CatRow { id: string; total: number; count: number; pct: number; prev: number | null; places: Group[] }
export interface Skipped { id: string; name: string; why: string; out: number; in: number; ops: Op[] }
export interface Report {
  month: string; total: number; income: number; count: number;
  d: ReturnType<typeof delta>;
  src: Record<Source, number>;
  cats: CatRow[]; places: Group[]; often: Group[]; people: (Group & { back: number })[]; from: Group[];
  days: number[]; weekdays: { name: string; avg: number }[];
  small: { count: number; total: number }; fees: number; loans: number; subs: Group[];
  saved: number;
  skipped: Skipped[];
  cover: { bank: 'kaspi' | 'halyk'; c: Cover }[];
  notes: Note[];
  tips: Tip[]; odd: Odd[]; clear: Clarity;
}
export interface Note { icon: string; tone: 'b' | 'g' | 'y' | 'r'; title: string; text: string }

const SMALL = 2000;
const pctOf = (v: number, all: number) => { const p = (v / all) * 100; return p > 0 && p < 1 ? '<1%' : Math.round(p) + '%'; };

export function report(all: Op[], profile: Pick<Profile, 'statements' | 'rules' | 'okay'>, m: string, now: string): Report {
  const base = counted(all), list = inMonth(base, m), spent = list.filter(o => o.kind === 'out'), total = sum(spent), income = sum(list, 'in'), d = delta(all, m, now);
  const before = inMonth(base, d.prev).filter(o => Number(o.date.slice(8)) <= d.day), prevCat = byKey(before, o => o.cat) as Record<string, number>;
  const cats: CatRow[] = byCat(spent).map(([id, v]) => {
    const ops = spent.filter(o => o.cat === id);
    return { id, total: v, count: ops.length, pct: (v / total) * 100, prev: d.was ? prevCat[id] ?? 0 : null, places: groupTitles(ops).sort((a, b) => b.total - a.total) };
  });
  const isPlace = (o: Op) => !['transfer', 'family', 'withdraw', 'fee', 'loan', 'gift'].includes(o.cat) && !/^Перевод/.test(o.title);
  const groups = groupTitles(spent.filter(isPlace));
  const places = [...groups].sort((a, b) => b.total - a.total).slice(0, 7), often = groups.filter(g => g.count > 1).sort((a, b) => b.count - a.count || b.total - a.total).slice(0, 5);
  const month = inMonth(all, m).filter(o => !o.excluded && !o.own);
  const back = groupTitles(month.filter(isPerson), 'in');
  const people = groupTitles(month.filter(isPerson)).map(g => ({ ...g, title: personOf(g), back: back.find(b => b.key === g.key)?.total ?? 0 })).sort((a, b) => b.total - a.total);
  const from = groupTitles(list, 'in').map(g => ({ ...g, title: personOf(g) })).sort((a, b) => b.total - a.total);

  const end = m === monthOf(now) ? Number(now.slice(8)) : daysIn(m), days = Array.from({ length: daysIn(m) }, () => 0);
  const buys = days.slice();
  for (const o of spent) { const i = Number(o.date.slice(8)) - 1; days[i] += o.amount; if (isPlace(o)) buys[i] += o.amount; }
  // Дни недели сравниваем только по покупкам: аренда или большой перевод исказили бы картину
  const wd = Array.from({ length: 7 }, () => ({ s: 0, n: 0 }));
  for (let i = 0; i < end; i++) { const w = wd[parse(`${m}-${String(i + 1).padStart(2, '0')}`).getDay()]; w.s += buys[i]; w.n++; }
  const weekdays = [1, 2, 3, 4, 5, 6, 0].map(i => ({ name: weekdayName(i), avg: wd[i].n ? wd[i].s / wd[i].n : 0 }));
  const tiny = spent.filter(o => o.amount < SMALL && isPlace(o));
  const small = { count: tiny.length, total: sum(tiny) };
  const byId = Object.fromEntries(cats.map(c => [c.id, c.total])) as Record<string, number>;
  const fees = byId.fee ?? 0, loans = byId.loan ?? 0, subs = groupTitles(spent.filter(o => o.cat === 'subs')).sort((a, b) => b.total - a.total);
  const dep = inMonth(all, m).filter(o => o.own === 'own' && /депозит/i.test(o.title)), saved = sum(dep) - sum(dep, 'in');

  // Всё, что не вошло в траты и доходы, показываем с причиной
  const raw = inMonth(all, m), left = cashLeft(all), skipped: Skipped[] = [];
  const skip = (id: string, name: string, why: string, ops: Op[]) => { if (ops.length) skipped.push({ id, name, why, out: sum(ops), in: sum(ops, 'in'), ops: ops.sort((a, b) => b.date.localeCompare(a.date)) }); };
  const live = raw.filter(o => !o.excluded);
  skip('own', t('Между своими счетами'), t('Деньги остались у вас: Kaspi, Halyk, депозит'), live.filter(o => o.own === 'own'));
  skip('cashin', t('Внесение наличных'), t('Вы положили на карту свои же деньги'), live.filter(o => o.own === 'cashin'));
  skip('loan', t('Полученные кредиты'), t('Это деньги банка, а не доход'), live.filter(o => o.own === 'loan'));
  skip('refund', t('Покупки с возвратом'), t('Купили и вернули, в итоге ноль'), live.filter(o => o.own === 'refund'));
  skip('debt', t('Қарыз'), t('Деньги в долг вернутся, поэтому это не трата'), live.filter(o => !o.own && isDebt(o)));
  const cash = live.flatMap(o => { const w = left.get(o.id), used = w ? w.spent.reduce((s, x) => s + x.sum, 0) : 0; return used ? [{ ...o, amount: used }] : []; });
  skip('cash', t('Снятые наличные'), t('Эти деньги уже посчитаны как наличные траты'), cash);
  skip('excluded', t('Исключено вручную'), t('Вы отметили «Не учитывать в аналитике»'), raw.filter(o => o.excluded));

  const banks = (['kaspi', 'halyk'] as const).filter(b => profile.statements.some(s => s.bank === b));
  const cover = banks.map(bank => ({ bank, c: coverage(profile.statements, bank, m, now) }));

  const notes: Note[] = [];
  const top = cats[0];
  if (top) {
    const p = top.places[0];
    notes.push({ icon: 'chart', tone: 'b', title: t('Больше всего ушло на «{0}»', t(cat(top.id).name)), text: t('{0}, это {1} всех трат.', tenge(top.total), pctOf(top.total, total)) + (p && top.places.length > 1 ? ' ' + t('Главное здесь: {0}, {1}.', show(p.title), tenge(p.total)) : '') });
  }
  if (income && total > income) notes.push({ icon: 'warn', tone: 'r', title: t('Потрачено больше, чем получено'), text: t('Доход {0}, траты {1}. Разница {2}.', tenge(income), tenge(total), tenge(total - income)) });
  else if (income && total) notes.push({ icon: 'check', tone: 'g', title: t('Осталось {0}', tenge(income - total)), text: t('Это {0} дохода за месяц.', pctOf(income - total, income)) });
  if (saved > 0) notes.push({ icon: 'lock', tone: 'g', title: t('Отложено на депозит {0}', tenge(saved)), text: t('Это не трата, деньги остались у вас.') });
  if (d.was) {
    const up = cats.filter(c => c.prev !== null && c.total - c.prev > Math.max(3000, total * 0.02)).sort((a, b) => b.total - b.prev! - (a.total - a.prev!))[0];
    if (up) notes.push({ icon: 'up', tone: 'y', title: t('Сильнее всего выросло: {0}', t(cat(up.id).name)), text: up.prev ? t('За {0} было {1}, теперь {2}.', d.partial ? `1–${d.day} ${monthGen(d.prev)}` : monthName(d.prev).toLowerCase(), tenge(up.prev), tenge(up.total)) : t('В прошлом месяце таких трат не было, теперь {0}.', tenge(up.total)) });
  }
  if (loans) notes.push({ icon: 'cal', tone: 'y', title: t('Кредиты и рассрочки: {0}', tenge(loans)), text: income ? t('Это {0} дохода за месяц.', pctOf(loans, income)) : t('Это {0} всех трат.', pctOf(loans, total)) });
  if (people.length) notes.push({ icon: 'user', tone: 'b', title: t('Переводы людям: {0}', tenge(people.reduce((s, x) => s + x.total, 0))), text: t('Людей: {0}. Больше всего получает {1}: {2}.', people.length, people[0].title, tenge(people[0].total)) });
  if (small.count >= 5) notes.push({ icon: 'cash', tone: 'b', title: t('Мелкие покупки сложились в {0}', tenge(small.total)), text: t('Их {0}, каждая дешевле {1}.', small.count, tenge(SMALL)) });
  const we = wd[0].s + wd[6].s, weN = wd[0].n + wd[6].n, wk = buys.reduce((a, b) => a + b, 0) - we, wkN = end - weN;
  if (weN >= 2 && wkN >= 5 && we && wk) {
    const a = we / weN, b = wk / wkN;
    if (a > b * 1.25) notes.push({ icon: 'cal', tone: 'b', title: t('В выходные вы тратите больше'), text: t('{0} в день против {1} в будни.', tenge(a), tenge(b)) });
    else if (b > a * 1.25) notes.push({ icon: 'cal', tone: 'b', title: t('В будни вы тратите больше'), text: t('{0} в день против {1} в выходные.', tenge(b), tenge(a)) });
  }
  if (subs.length) notes.push({ icon: 'list', tone: 'b', title: t('Подписки: {0} в месяц', tenge(subs.reduce((s, x) => s + x.total, 0))), text: subs.slice(0, 4).map(x => x.title).join(', ') + '. ' + t('За год это {0}.', tenge(subs.reduce((s, x) => s + x.total, 0) * 12)) });
  if (fees) notes.push({ icon: 'warn', tone: 'y', title: t('Банкам ушло {0}', tenge(fees)), text: t('Столько вы заплатили за комиссии и обслуживание карт.') });
  const max = Math.max(...days), di = days.indexOf(max);
  if (max > 0 && spent.length > 5) {
    const that = spent.filter(o => Number(o.date.slice(8)) === di + 1).sort((a, b) => b.amount - a.amount)[0];
    notes.push({ icon: 'chart', tone: 'b', title: t('Самый дорогой день: {0}', dayMonth(`${m}-${String(di + 1).padStart(2, '0')}`)), text: t('{0} за день. Самая крупная трата: {1}, {2}.', tenge(max), show(that.title), tenge(that.amount)) });
  }
  return { month: m, total, income, count: list.length, d, src: bySource(list), cats, places, often, people, from, days, weekdays, small, fees, loans, subs, saved, skipped, cover, notes, tips: tips(all, m), odd: unusual(all, m, now, profile.okay), clear: clarity(all, profile.rules, m) };
}

/** Сравнение с прошлым месяцем одной фразой */
export function versus(d: ReturnType<typeof delta>): string {
  if (!d.cur) return t('Трат пока нет');
  if (d.pct === null) return t('Сравнивать пока не с чем');
  const than = d.partial ? `1–${d.day} ${monthGen(d.prev)}` : monthName(d.prev).toLowerCase();
  return d.pct === 0 ? t('Столько же, сколько за {0}', than) : d.pct > 0 ? t('На {0}% больше, чем за {1}', d.pct, than) : t('На {0}% меньше, чем за {1}', -d.pct, than);
}

/** Названия, которые придумало приложение, переводим; названия магазинов и имена оставляем */
export const show = (title: string) => (title.startsWith('Перевод: ') ? t('Перевод') + ': ' + title.slice(9).replace(/^карта /, t('карта') + ' ') : t(title));

/** Весь отчёт текстом: чтобы отправить себе или вставить в работу */
export function asText(r: Report): string {
  const L: string[] = [], line = (a: string, b: string) => L.push(`${a}: ${b}`);
  L.push(t('Полный разбор трат') + ': ' + monthLabel(r.month));
  line(t('Потрачено'), tenge(r.total)); line(t('Доходы'), tenge(r.income));
  for (const s of ['kaspi', 'halyk', 'cash'] as const) if (r.src[s]) line(t(SOURCES[s]), tenge(r.src[s]));
  L.push('', t('По категориям') + ':');
  for (const c of r.cats) { line(t(cat(c.id).name), `${tenge(c.total)} (${pctOf(c.total, r.total)})`); for (const p of c.places.slice(0, 5)) L.push(`   ${show(p.title)}, ${p.count} ${plural(p.count, 'раз', 'раза', 'раз')}: ${tenge(p.total)}`); }
  L.push('', t('Главное') + ':');
  for (const n of r.notes) L.push(`${n.title}. ${n.text}`);
  if (r.odd.length) { L.push('', t('Нетипичные траты') + ':'); for (const x of r.odd) L.push(`${x.title}. ${x.text}`); }
  if (r.tips.length) { L.push('', t('Где можно сэкономить') + ':'); for (const x of r.tips) L.push(`${x.title}. ${x.text} ${t('Останется {0}.', tenge(x.save))}`); }
  return L.join('\n');
}
export const reportMonths = (ops: Op[], now: string) => {
  const first = ops.reduce((a, o) => (o.date < a ? o.date : a), now).slice(0, 7), r: string[] = [];
  for (let m = monthOf(now); m >= first; m = addMonths(m, -1)) r.push(m);
  return r;
};
