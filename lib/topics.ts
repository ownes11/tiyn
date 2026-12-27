import type { Op } from './types.ts';
import { isPerson } from './review.ts';
import { ruleKey } from './categories.ts';

/*
 * Слова, которые уже категории: «такси» это только часть «Транспорта», а «кофе» часть «Кафе».
 * В выписке такого слова обычно нет, там стоит «Яндекс Go» или «Starbucks», поэтому для каждой темы записано, какие места к ней относятся.
 * asked — как о теме спрашивают, place — как называются её места. Новая тема добавляется одной строкой, перевод названия в kk.ts.
 */
export interface Topic { name: string; asked: RegExp; place: RegExp }
/** Совпадение только с начала слова: «такси» найдётся в «ИП Такси», но «bolt» не найдётся в «Thunderbolt» */
const at = (s: string) => new RegExp(`(?<![\\p{L}\\d])(?:${s})`, 'u');

export const TOPICS: Topic[] = [
  { name: 'Такси', asked: /^(такси|таксиге|таксиде|taxi)$/u, place: at('такси(?!ст)|taxi|яндекс go|yandex.?go|in.?drive|индрайв|uber(?!.*eats)|bolt(?!\\p{L})|максим$') },
  { name: 'Бензин', asked: /^(бензин(а|ом|ге)?|топлив[оа]|заправк[аиуе]|заправок|азс|жанармай(ға)?)$/u, place: at('азс|азк|агзс|azs|бензин|benzin|заправ|топлив|жанар ?май|zhanarmai|petrol|fuel|qazaq ?oil|гелиос|helios|sinooil|gas energy|compass|kazmunay|казмунай|kmg|gazprom|газпром|shell(?!\\p{L})') },
  { name: 'Кофе', asked: /^(кофе|кофеге|coffee)$/u, place: at('кофе|кофи|coffee|kofe|cofe|starbucks|starcoffee|капучино|латте|\\S+coffee') },
  { name: 'Аптеки', asked: /^(аптек[аиуе]?|дәріхана(ға|да)?)$/u, place: at('аптек|apteka|дәріхана|дарихана|darihana|darikhana|europharma|биосфера|зерде|рауза|садыхан|гиппократ|долголет|\\S*фарм(?!ер)|\\S*pharm') },
  { name: 'Доставка еды', asked: /^(доставк[ауие]|жеткізу(ге)?)$/u, place: at('wolt|glovo|chocofood|яндекс еда|uber.*eats') },
  { name: 'Автобус', asked: /^(автобус(ы|а|ов|қа)?)$/u, place: at('автобус|avtobus|avtobys|автобыс|онай|onay') },
  { name: 'Кино', asked: /^(кино|кинотеатр(а|ы|ов)?|киноға)$/u, place: at('кино(?!поиск)|kino(?!poisk)|cinema|chaplin|чаплин|lumiera|люмьера|arman 3d') },
];

export const topicOf = (word: string) => TOPICS.find(x => x.asked.test(word));
/** Человек по имени Максим не такси: переводы людям в темы не входят */
export const inTopic = (o: Pick<Op, 'title'>, x: Topic) => !isPerson(o) && x.place.test(ruleKey(o.title));
