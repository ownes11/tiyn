import type { Op, Source } from './types.ts';
import { cat, ruleKey, SOURCES } from './categories.ts';
import { addDays, addMonths, dayMonth, lastDay, monthLabel, monthOf, span, weekStart } from './dates.ts';
import { byCat, counted, sum } from './stats.ts';
import { QUESTIONS, type Answer } from './answers.ts';
import { lastMonth } from './insights.ts';
import { ending, stem } from './ai.ts';
import { plural, tenge } from './format.ts';
import { show } from './report.ts';
import { inTopic, topicOf, type Topic } from './topics.ts';
import { t } from './i18n.ts';

/*
 * Простые вопросы Tiyn считает сам: «сколько ушло на кафе в декабре», «сколько перевёл маме в этом году».
 * Слова уже категории («такси», «бензин») описаны в topics.ts.
 * Правило строгое: в вопросе должно быть понятно каждое слово. Хоть одно неизвестное, и вопрос сложный, на него ответит ИИ.
 * Лучше лишний раз отдать вопрос ИИ, чем уверенно ответить не на то.
 */
export interface Free extends Answer { /** Чем открыть эти же операции на экране «Операции» */ open?: { q?: string; cat?: string; src?: Source; from: string; to: string } }

const CATS: [string, RegExp][] = [
  ['food', /^(продукт\p{L}*|азық\p{L}*)$/u], ['cafe', /^(кафе|кафеге|кафеде|кафелерге|кофейн\p{L}*|дәмхана\p{L}*)$/u], ['rest', /^(ресторан\p{L}*|мейрамхана\p{L}*)$/u], ['transport', /^(транспорт\p{L}*|көлік\p{L}*)$/u],
  ['market', /^(рынок|рынке|рынки|базар\p{L}*)$/u], ['home', /^(жиль[её])$/u], ['phone', /^(связь|байланыс\p{L}*)$/u], ['health', /^(здоровь[ея]|лекарств\p{L}*|денсаулы\p{L}*)$/u], ['fun', /^(развлечени\p{L}*|ойын-сауық\p{L}*)$/u],
  ['subs', /^(подписк\p{L}*|жазылым\p{L}*)$/u], ['study', /^(уч[её]б[уеы]|оқу\p{L}{0,3})$/u], ['travel', /^(поездк[иу]|путешестви\p{L}*|сапар\p{L}*)$/u], ['charity', /^(благотворительност\p{L}*|садак[уае]|садақа\p{L}*)$/u],
  ['gift', /^(подар(ок|ки|ков)|сыйлық\p{L}*)$/u], ['loan', /^(кредит\p{L}*|несие\p{L}*)$/u], ['gov', /^(налог\p{L}*|штраф\p{L}*|салық\p{L}*)$/u], ['fee', /^(комисси\p{L}*)$/u], ['family', /^(семь[юеяи]|отбасы\p{L}*)$/u],
  ['salary', /^(зарплат\p{L}*|жалақы\p{L}*)$/u], ['stipend', /^(стипенди\p{L}*|шәкіртақы\p{L}*)$/u],
];
const MONTHS = [/^(январ|қаңтар)/u, /^(феврал|ақпан)/u, /^(март|наурыз)/u, /^(апрел|сәуір)/u, /^(ма[йяе]$|мамыр)/u, /^(июн|маусым)/u, /^(июл|шілде)/u, /^(август|тамыз)/u, /^(сентябр|қыркүйек)/u, /^(октябр|қазан($|да|ға))/u, /^(ноябр|қараша)/u, /^(декабр|желтоқсан)/u];
const SRC: [Source, RegExp][] = [['kaspi', /^(kaspi|каспи)$/u], ['halyk', /^(halyk|халык|халық)$/u], ['cash', /^(наличны(ми|х|е)|наличкой|қолма-қол)$/u]];
const SPEND = /^(потратила?|потрачено|тратила?|трачу|ушло|уходило|уходит|расход(ы|ов)?|трат(ы|а)?|заплатила?|перев[её]ла?|отправила?|скинула?|закинула?|кидала?|переводила?|отправляла?|перечислила?|переводы|переводов|купила?|потратили|жұмсадым|жұмсалды|кетті|шығын\p{L}{0,4}|жібердім|аудардым|төледім)$/u;
const GET = /^(получила?|прислала?|присылала?|жіберді|аударды|поступило|заработала?|пришло|приходило|доход(ы|ов|а)?|түсті|кіріс\p{L}{0,4}|алдым)$/u;
const MAX = /^(сам(ая|ую|ые)|крупн(ая|ую|ые)|больш(ая|ую|ие)|дорог(ая|ую|ие)|ең|үлкен|ірі|қымбат)$/u;
const NOISE = /^(сколько|скока|қанша|я|мне|мной|мен|менің|маған|у|меня|мы|на|в|во|за|по|из|со?|от|до|и|же|ли|было|всего|итого|денег|деньги|тенге|теңге|тг|ақша\p{L}{0,2}|общ(ая|ий|ие)|сумма|какая|какие|какой|қандай|мо[йяиё]|мои|покупк[аиу]|покупок|операци[йия]|раз|рет|рахмет|спасибо|пожалуйста|скажи|покажи|расскажи|посчитай|үшін|бойынша|барлығы|болды|айда|айы|айға|жылы)$/u;

/** «Сколько мне перевёл Ержан» спрашивает о том, что пришло, хотя глагол тот же */
const TOME = / (мне|маған) (\S+ ){0,3}(перевел|переводил|отправил|отправлял|скинул|закинул|кидал|перечислил)а? | (перевел|переводил|отправил|отправлял|скинул|закинул|кидал|перечислил)а? (\S+ ){0,2}мне /u;
const NUMS: Record<string, number> = { два: 2, две: 2, три: 3, четыре: 4, пять: 5, шесть: 6, екі: 2, үш: 3, алты: 6 };

const LAT: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ы: 'y', э: 'e', ю: 'yu', я: 'ya' };
/** «Магнум» и Magnum это одно место */
const latin = (s: string) => [...s].map(c => LAT[c] ?? c).join('');
const words = (s: string) => ruleKey(s).split(/[^\p{L}\d-]+/u).filter(Boolean);
const same = (word: string, asked: string) => {
  if (asked.length === 1) return word === asked;
  if (word.length < 3 || asked.length < 3) return false;
  const s = stem(word);
  return word === asked || word === latin(asked) || (s.length >= 3 && asked.startsWith(s) && ending(asked.slice(s.length)));
};

/** Готовые вопросы узнаём целиком */
const READY: [string, RegExp][] = [
  ['top', /^(на что|куда) (у меня |я )?(уходит|уходят|ушло|ушли|трачу|потратила?)( (больше всего|деньги|мои деньги|больше всего денег))*$/u],
  ['people', /^кому я (чаще всего|больше всего) (перевожу|отправляю)$/u], ['often', /^где я (плачу|трачу|покупаю) чаще всего$/u],
  ['grow', /^что выросло с прошлого месяца$/u], ['end', /^сколько (я )?потрачу к концу месяца$/u],
];

export function free(question: string, all: Op[], now: string): Free | null {
  const text = question.trim().toLowerCase().normalize().replace(/\u0451/g, '\u0435').replace(/[?!.,«»"]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text || !all.length) return null;
  const ready = QUESTIONS.find(x => READY.some(([id, re]) => id === x.id && re.test(text)) || t(x.q).toLowerCase().replace(/\?$/, '') === question.trim().toLowerCase().replace(/\?$/, ''));
  if (ready) { const a = ready.run(all, now); return { ...a, text: a.text.charAt(0).toUpperCase() + a.text.slice(1) }; }

  // Время: убираем из вопроса целые обороты, остаток разбираем по словам
  let rest = ` ${text} `, from = '', to = '', label = '';
  const put = (a: string, b: string, l: string) => { if (from) return false; from = a; to = b; label = l; return true; };
  const cut = (re: RegExp, a: string, b: string, l: string) => { if (!re.test(rest)) return true; rest = rest.replace(re, ' '); return put(a, b, l); };
  const m = monthOf(now), prev = addMonths(m, -1), w = weekStart(now), y = now.slice(0, 4), last = String(+y - 1);
  const back = (n: number) => { const x = addMonths(m, -n), d = x + now.slice(7); return d > lastDay(x) ? lastDay(x) : d; };
  const ok = [
    cut(/ (за |в )?(эт(от|ом) месяце?|текущ(ий|ем) месяце?|с начала месяца|осы айда|бұл айда) /u, m + '-01', lastDay(m), monthLabel(m)),
    cut(/ (за |в )?(прошл(ый|ом) месяце?|өткен айда) /u, prev + '-01', lastDay(prev), monthLabel(prev)),
    cut(/ (за |на )?(эту|этой) недел[юе] | осы аптада /u, w, addDays(w, 6), t('эта неделя')),
    cut(/ (за |на )?(прошл(ую|ой)) недел[юе] | өткен аптада /u, addDays(w, -7), addDays(w, -1), span(addDays(w, -7), addDays(w, -1))),
    cut(/ (за |в )?(этот год|этом году|с начала года) | (осы жылы|биыл) /u, y + '-01-01', y + '-12-31', y),
    cut(/ (за |в )?(прошл(ый|ом) году?) | былтыр /u, last + '-01-01', last + '-12-31', last),
    cut(/ за (все время|всё время) | барлық уақытта /u, '2000-01-01', '2999-12-31', t('всё время')),
    cut(/ сегодня | бүгін /u, now, now, dayMonth(now)), cut(/ вчера | кеше /u, addDays(now, -1), addDays(now, -1), dayMonth(addDays(now, -1))),
    // «За год» без слова «этот» понимаем как последние 12 месяцев и так и подписываем
    cut(/ за (весь |целый |последний )?год | бір жылда | соңғы жылда /u, addDays(back(12), 1), now, t('последние 12 месяцев')),
    cut(/ за (последние )?(полгода|пол года) | жарты жылда /u, addDays(back(6), 1), now, t('последние {0} мес.', 6)),
    cut(/ за (последний )?месяц | бір айда | соңғы айда /u, addDays(back(1), 1), now, t('последний месяц')),
    cut(/ за (последнюю )?неделю | бір аптада | соңғы аптада /u, addDays(now, -6), now, t('последние 7 дней')),
  ].every(Boolean);
  if (!ok) return null;
  const rm = rest.match(/ (?:за последние |за |соңғы )(\d{1,2}|\p{L}+) (?:месяца|месяцев|айда) /u), nm = rm ? Number(rm[1]) || NUMS[rm[1]] : 0;
  if (rm && nm) { rest = rest.replace(rm[0], ' '); if (!put(addDays(back(nm), 1), now, t('последние {0} мес.', nm))) return null; }
  const ry = rest.match(/ (20\d\d)( (год|году|года|жылы))? /);
  if (ry) rest = rest.replace(ry[0], ' ');

  let spend = false, get = false, max = false, count = / сколько раз | неше рет | қанша рет /u.test(rest), src: Source | undefined;
  const cats = new Set<string>(), topics = new Set<Topic>(), titles: string[] = [], ops = counted(all);
  const vocab = new Set(ops.flatMap(o => words(o.title.replace(/^Перевод: /, ''))));
  const tome = TOME.test(rest);
  rest = rest.replace(/ (доставк\p{L}) еды /u, ' $1 ');
  let after = false; // предыдущее слово было именем
  for (const x of rest.split(' ').filter(Boolean)) {
    const name = after; after = false;
    // «Алишер А»: буква после имени это начало фамилии
    if (name && x.length === 1 && vocab.has(x)) { titles.push(x); after = true; continue; }
    const mi = MONTHS.findIndex(r => r.test(x)), c = CATS.find(r => r[1].test(x)), s = SRC.find(r => r[1].test(x)), theme = topicOf(x);
    if (mi >= 0) {
      const mm = String(mi + 1).padStart(2, '0'), yy = ry?.[1] ?? (`${y}-${mm}` > m ? last : y);
      if (!put(`${yy}-${mm}-01`, lastDay(`${yy}-${mm}`), monthLabel(`${yy}-${mm}`))) return null;
    } else if (SPEND.test(x)) { if (tome) get = true; else spend = true; } else if (GET.test(x)) get = true; else if (MAX.test(x)) max = true;
    else if (s) { if (src) return null; src = s[0]; }
    else if (c) cats.add(c[0]);
    // Тему проверяем раньше названий: иначе «такси» нашло бы только записи «Такси», но не «Яндекс Go»
    else if (theme) topics.add(theme);
    else if (NOISE.test(x)) continue;
    else if ([...vocab].some(v => same(v, x))) { titles.push(x); after = true; }
    else return null;
  }
  if (ry && !from) put(ry[1] + '-01-01', ry[1] + '-12-31', ry[1]);
  if (/ неше /.test(rest) && !count) return null;
  const inc = [...cats].some(c => c === 'salary' || c === 'stipend');
  if ((spend && get) || (inc && (spend || cats.size > 1)) || (titles.length && cats.size) || (topics.size && (get || titles.length || cats.size))) return null;
  if (!spend && !get && !max && !count && !titles.length && !cats.size && !topics.size) return null;
  if (!max && !/(^| )(сколько|скока|қанша|неше|какая|какие|қандай|покажи|посчитай|расходы|траты|доходы)( |$)/u.test(text)) return null;
  // «Самая большая» спрашивает одну трату, а «сколько раз» её не касается
  if (max && (count || get)) return null;

  const kind = get || inc ? 'in' : 'out';
  if (!from) { const mm = lastMonth(ops, now); put(mm + '-01', lastDay(mm), monthLabel(mm)); }
  const fits = (o: Op) => o.kind === kind && (!src || o.source === src) && (!cats.size || cats.has(cat(o.cat).id)) && (!topics.size || [...topics].some(x => inTopic(o, x))) && titles.every(x => words(o.title.replace(/^Перевод: /, '')).some(v => same(v, x)));
  const mine = ops.filter(fits);
  const list = mine.filter(o => o.date >= from && o.date <= to), total = sum(list, kind), big = [...list].sort((a, b) => b.amount - a.amount);
  // Несколько людей или мест подходят под одно слово: пусть человек увидит, кого посчитали
  const names = [...new Set((list.length ? list : mine).filter(() => titles.length || topics.size).map(o => show(o.title)))];
  if (titles.length && !mine.length) return null;
  const theme = [...topics].map(x => t(x.name)).join(', ');
  // Тема названа словом человека, а в скобках места, которые в неё попали: сразу видно, что именно посчитано
  const listed = names.slice(0, 3).join(', ') + (names.length > 3 ? '…' : '');
  const what = [theme ? theme + (list.length && names.some(n => n !== theme) ? ` (${listed})` : '') : names.length ? listed : [...cats].map(c => t(cat(c).name)).join(', ') || (kind === 'in' ? t('Доходы') : t('Расходы')), src ? t(SOURCES[src]) : '', label].filter(Boolean).join(', ');
  const places = topics.size > 0 && names.length !== 1; // несколько мест одним поиском не открыть, кнопку не показываем
  const open = places ? undefined : { from: from < '2001' ? '' : from, to: from < '2001' ? '' : to, ...(src ? { src } : {}), ...(cats.size === 1 ? { cat: [...cats][0] } : {}), ...(titles.length || topics.size ? { q: names.length === 1 ? names[0].replace(/^[^:]+: /, '') : titles[0] } : {}) };
  if (!list.length) return { text: t('{0}: операций не нашлось.', what), rows: [], note: topics.size ? t('Tiyn узнаёт такие траты по названию места. Если платили переводом человеку, он их не увидит.') : to >= now ? t('Если выписка за это время не загружена, Tiyn о ней не знает.') : undefined };
  const n = `${list.length} ${plural(list.length, 'операция', 'операции', 'операций')}`;
  const top = (l: Op[]) => l.slice(0, 3).map(o => [show(o.title), dayMonth(o.date), tenge(o.amount)] as [string, string, string]);
  if (max) return { text: t('{0}: самая крупная операция {1}.', what, tenge(big[0].amount)), rows: top(big), open };
  const head = count ? t('{0}: {1} на {2}.', what, n, tenge(total)) : t('{0}: {1}. Всего {2}.', what, tenge(total), n);
  const rows = !cats.size && !titles.length && !topics.size ? byCat(list, kind).slice(0, 4).map(([c, v]) => [t(cat(c).name), t('{0}%', Math.round((v / total) * 100)), tenge(v)] as [string, string, string]) : list.length > 1 ? top(big) : [];
  // Для целого месяца сразу видно, больше это обычного или меньше
  const was = from.endsWith('-01') && to === lastDay(monthOf(from)) && to < now ? addMonths(monthOf(from), -1) : '', old = was ? sum(mine.filter(o => monthOf(o.date) === was), kind) : 0;
  return { text: head, rows, open, note: old ? t('{0}: {1}.', monthLabel(was), tenge(old)) : undefined };
}
