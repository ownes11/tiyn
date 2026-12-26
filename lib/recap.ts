import type { Op } from './types.ts';
import { cat } from './categories.ts';
import { dayMonth, daysIn, monthOf } from './dates.ts';
import { plural, tenge } from './format.ts';
import { isPerson } from './review.ts';
import { show, versus } from './report.ts';
import { bySource, byCat, counted, delta, groupTitles, inMonth, sum, topDay } from './stats.ts';
import { t } from './i18n.ts';

/** Итоги месяца: несколько коротких слайдов и звание по тому, на что человек тратил заметнее всего */
export interface Badge { id: string; cat: string; name: string; line: string; fact: string; count: number; /** Свой значок, если у категории он слишком общий */ pic?: string }
export interface Slide { id: 'total' | 'top' | 'place' | 'day' | 'badge'; cat?: string; kicker: string; big: string; lines: string[] }
export interface Recap { month: string; open: boolean; slides: Slide[]; badge: Badge }

const COFFEE = /coffee|cofe|кофе|starbucks|капучино|латте|эспрессо/i;
const FUEL = /азс|азк|agzs|бензин|benzin|petrol|заправ|жанармай|helios|гелиос|sinooil|синойл|qazaq ?oil|казмунай|kazmunay|газпром/i;
/** Обычная доля категории в тратах. Звание даём за то, что заметно больше обычного: иначе все были бы «хозяевами холодильника» */
const NAMES: Record<string, [name: string, line: string, share: number]> = {
  food: ['Шеф домашней кухни', 'Дома всегда найдётся что-нибудь вкусное.', 0.35], cafe: ['Гурман', 'Вы точно знаете, где в городе вкусно.', 0.12],
  rest: ['Ресторанный критик', 'Официанты узнают вас с порога.', 0.1],
  transport: ['Городской странник', 'Город вы видите в основном из окна.', 0.1], market: ['Знаток базара', 'Лучшие помидоры и лучшая цена всегда у вас.', 0.06],
  shop: ['Шопоголик', 'Корзина пустой не бывает.', 0.13], home: ['Хранитель очага', 'Главные деньги месяца остались дома.', 0.4],
  phone: ['Всегда на связи', 'Вас можно найти в любое время.', 0.1], health: ['Хранитель здоровья', 'Здоровье у вас на первом месте.', 0.07],
  beauty: ['Звезда месяца', 'Красота и спорт получили своё.', 0.06], fun: ['Душа компании', 'Скучать в этом месяце было некогда.', 0.06],
  subs: ['Цифровой житель', 'Сериалы, музыка и сервисы живут с вами.', 0.1], study: ['Вечный студент', 'Самая надёжная покупка месяца: знания.', 0.12],
  work: ['Трудоголик', 'Даже траты у вас рабочие.', 0.08], travel: ['Путешественник', 'Чемодан стоит наготове.', 0.12],
  family: ['Опора семьи', 'Близкие знают, на кого можно положиться.', 0.15], gift: ['Щедрая душа', 'Дарить вам нравится больше, чем покупать себе.', 0.08],
  charity: ['Большое сердце', 'Вы помогаете тем, кому это нужнее.', 0.05],
  loan: ['Укротитель кредитов', 'Платёж за платежом, и долг всё меньше.', 0.25], transfer: ['Мастер переводов', 'Ваши деньги путешествуют быстрее вас.', 0.4],
  withdraw: ['Ценитель наличных', 'Шелест купюр вам ближе, чем оплата картой.', 0.3],
};
const HABIT = new Set(['food', 'cafe', 'rest', 'transport', 'market', 'shop', 'health', 'beauty', 'fun', 'subs', 'phone']);
const times = (n: number) => `${n} ${plural(n, 'раз', 'раза', 'раз')}`;
const percent = (v: number, all: number) => { const x = (v / all) * 100; return x > 0 && x < 1 ? '<1%' : Math.round(x) + '%'; };

export function badge(list: Op[], total: number, income: number, closed: boolean): Badge {
  const out = list.filter(o => o.kind === 'out'), make = (id: string, c: string, name: string, line: string, ops: Op[]): Badge =>
    ({ id, cat: c, name: t(name), line: t(line), count: ops.length, fact: t('{0} за месяц, {1}. Это {2} всех трат.', times(ops.length), tenge(sum(ops)), percent(sum(ops), total)) });
  const plainFact = t('{0} {1} за месяц на {2}.', out.length, plural(out.length, 'трата', 'траты', 'трат'), tenge(total));
  if (out.length < 5) return { id: 'quiet', cat: 'other', name: t('Тихий месяц'), line: t('Трат почти нет, звание появится, когда их станет больше.'), fact: plainFact, count: out.length };
  const all: { score: number; b: Badge }[] = [];
  const coffee = out.filter(o => o.cat === 'cafe' && COFFEE.test(o.title)), fuel = out.filter(o => o.cat === 'transport' && FUEL.test(o.title));
  // Кофе стоит недорого, поэтому здесь важно, сколько раз, а не сколько денег
  if (coffee.length >= 6) all.push({ score: coffee.length / 4, b: { ...make('coffee', 'cafe', 'Кофеман', 'Утро начинается не с будильника.', coffee), pic: 'coffee' } });
  if (fuel.length >= 3 && sum(fuel) >= total * 0.08) all.push({ score: sum(fuel) / total / 0.07, b: { ...make('fuel', 'transport', 'Повелитель дорог', 'Бак полный, маршрут построен.', fuel), pic: 'fuel' } });
  // Переводы без пометки и снятые наличные ничего не говорят о человеке, поэтому доли считаем без них, а звание за них даём последним
  const cats = byCat(out), vague = (id: string) => id === 'transfer' || id === 'withdraw' || id === 'other', known = cats.reduce((s, [id, v]) => s + (vague(id) ? 0 : v), 0);
  for (const [id, v] of cats) {
    const n = NAMES[id], ops = out.filter(o => o.cat === id);
    if (!n) continue;
    if (vague(id)) { if (v / total >= n[2]) all.push({ score: 1, b: make(id, id, n[0], n[1], ops) }); }
    // Одна покупка ещё не привычка
    else if (v / total >= 0.05 && (ops.length >= 3 || !HABIT.has(id))) all.push({ score: v / known / n[2], b: make(id, id, n[0], n[1], ops) });
  }
  const best = all.sort((a, b) => b.score - a.score)[0];
  // Экономию видно, только когда месяц закончился
  if (closed && income > 0 && total <= income * 0.6 && (!best || best.score < 2 || total <= income * 0.35)) return { id: 'saver', cat: 'salary', name: t('Мастер экономии'), line: t('Больше трети дохода осталось у вас.'), fact: t('Доход {0}, траты {1}.', tenge(income), tenge(total)), count: out.length };
  return best && best.score >= 1 ? best.b : { id: 'even', cat: 'other', name: t('Золотая середина'), line: t('Всего понемногу, и ничего лишнего.'), fact: plainFact, count: out.length };
}

export function recap(all: Op[], m: string, now: string): Recap | null {
  const list = inMonth(counted(all), m).filter(o => o.date <= now), out = list.filter(o => o.kind === 'out'), total = sum(out);
  if (!total) return null;
  const open = m === monthOf(now) && Number(now.slice(8)) < daysIn(m), d = delta(all, m, now), cash = bySource(out).cash, slides: Slide[] = [];
  slides.push({ id: 'total', kicker: open ? t('Пока потрачено') : t('За месяц потрачено'), big: tenge(total), lines: [versus(d), ...(cash / total >= 0.01 ? [t('Наличными: {0}', percent(cash, total))] : [])] });
  const cats = byCat(out), top = cats[0];
  slides.push({ id: 'top', cat: top[0], kicker: t('Больше всего ушло на'), big: t(cat(top[0]).name), lines: [t('{0}, это {1} всех трат', tenge(top[1]), percent(top[1], total)), ...(cats.length > 1 ? [t('Дальше: {0}', cats.slice(1, 3).map(([c, v]) => `${t(cat(c).name).toLowerCase()} ${tenge(v)}`).join(', '))] : [])] });
  const place = groupTitles(out.filter(o => !isPerson(o) && !['transfer', 'family', 'gift', 'charity', 'withdraw', 'fee', 'loan', 'gov', 'subs'].includes(o.cat))).filter(g => g.count > 1).sort((a, b) => b.count - a.count || b.total - a.total)[0];
  if (place) slides.push({ id: 'place', cat: place.cat, kicker: t('Чаще всего вы платили здесь'), big: show(place.title), lines: [`${times(place.count)}, ${tenge(place.total)}`] });
  const day = topDay(out)!, that = groupTitles(out.filter(o => o.date === day[0])).sort((a, b) => b.total - a.total);
  if (new Set(out.map(o => o.date)).size > 1) slides.push({ id: 'day', kicker: t('Самый дорогой день'), big: dayMonth(day[0]), lines: [tenge(day[1]), that.slice(0, 3).map(g => show(g.title)).join(', ')] });
  const b = badge(out, total, sum(list, 'in'), !open);
  slides.push({ id: 'badge', cat: b.cat, kicker: open ? t('Ваше звание на сегодня') : t('Ваше звание'), big: b.name, lines: [b.line, b.fact] });
  return { month: m, open, slides, badge: b };
}
