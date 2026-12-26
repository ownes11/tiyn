import type { Kind, Op, Source } from './types.ts';
import { byWords, merchant } from './merchants.ts';

export interface Category { id: string; name: string; color: string; words: string[] }

/** Цвета идут по спектру рассвета: голубой, синий, фиолетовый, розовый, янтарный. Белый значок читается на каждом.
 * Шесть самых частых (продукты, кафе, переводы, транспорт, покупки, наличные) проверены попарно и для людей, которые не различают цвета */
export const OUT: Category[] = [
  { id: 'food', name: 'Продукты', color: '#0A6DDD', words: ['продукт', 'хлеб', 'молоко', 'мясо', 'магазин', 'супермаркет', 'маркет', 'minimarket', 'market', 'supermarket', 'gastronom', 'гастроном', 'вода', 'азық'] },
  { id: 'rest', name: 'Рестораны', color: '#7A2E4D', words: ['ресторан', 'restaur', 'restoran', 'мейрамхана', 'стейкхаус'] },
  { id: 'cafe', name: 'Кафе', color: '#DF7B0C', words: ['кафе', 'кофе', 'обед', 'ужин', 'завтрак', 'шаурма', 'донер', 'пицц', 'бургер', 'столов', 'суши', 'чай', 'капучино', 'латте', 'питани', 'пекарн', 'coffee', 'cafe', 'burger', 'pizza', 'doner', 'sushi', 'bakery', 'kitchen', 'bistro', 'lounge', 'түскі ас'] },
  { id: 'transport', name: 'Транспорт', color: '#039DBB', words: ['такси', 'автобус', 'метро', 'бензин', 'заправк', 'азс', 'парковк', 'проезд', 'поезд', 'taxi', 'parking', 'petrol', 'зарядк', 'автомойк', 'жанармай'] },
  { id: 'market', name: 'Рынок', color: '#E4531F', words: ['базар', 'рынок', 'барахолк', 'фрукт', 'овощ', 'bazar'] },
  { id: 'shop', name: 'Покупки', color: '#C4207E', words: ['одежд', 'обувь', 'кроссовк', 'куртк', 'джинс', 'футболк', 'техник', 'electronics', 'shop', 'store', 'boutique', 'бутик', 'киім'] },
  { id: 'home', name: 'Дом', color: '#4D53D9', words: ['аренда', 'квартир', 'коммунал', 'коммуналь', 'свет', 'мебель', 'хозтовар', 'ремонт', 'осмд', 'осенерго', 'энерго', 'водоканал', 'газ', 'пәтер'] },
  { id: 'phone', name: 'Связь', color: '#0B9BA8', words: ['интернет', 'связь', 'байланыс', 'мобильн'] },
  { id: 'health', name: 'Здоровье', color: '#E2314E', words: ['аптек', 'лекарств', 'врач', 'стоматолог', 'анализ', 'клиник', 'витамин', 'медицин', 'медцентр', 'pharm', 'farm', 'drug', 'clinic', 'dental', 'дәрі', 'дәріхана', 'больниц'] },
  { id: 'beauty', name: 'Красота и спорт', color: '#CD46B7', words: ['салон', 'барбер', 'парикмахер', 'маникюр', 'фитнес', 'спортзал', 'тренаж', 'barber', 'beauty', 'fitness', 'gym', 'салон красоты', 'косметик'] },
  { id: 'fun', name: 'Развлечения', color: '#A738C5', words: ['кино', 'игр', 'концерт', 'боулинг', 'театр', 'cinema', 'ticket', 'билет', 'караоке', 'kidz'] },
  { id: 'subs', name: 'Подписки', color: '#8843DB', words: ['подписк', 'subscription', 'жазылым'] },
  { id: 'study', name: 'Учёба', color: '#2955D3', words: ['книг', 'учёб', 'учеб', 'курс', 'универ', 'тетрад', 'распечатк', 'репетитор', 'школ', 'детский сад', 'образован', 'college', 'university', 'оқу'] },
  { id: 'work', name: 'Работа', color: '#2F5573', words: ['работ', 'рабоч', 'коворкинг', 'командировк', 'офис', 'спецодежд', 'визитк', 'реклам', 'таргет', 'хостинг', 'бухгалтер', 'жұмыс', 'кеңсе'] },
  { id: 'travel', name: 'Поездки', color: '#068BC0', words: ['отель', 'гостиниц', 'авиабилет', 'hotel', 'hostel', 'airlines', 'avia', 'туризм'] },
  { id: 'transfer', name: 'Переводы', color: '#5E2ABC', words: ['перевод', 'перевел', 'перевёл', 'аударым'] },
  { id: 'family', name: 'Семья', color: '#E1497A', words: ['мама', 'маме', 'папа', 'папе', 'анам', 'әкем', 'родител', 'муж', 'мужу', 'жена', 'жене', 'сын', 'сыну', 'дочь', 'дочери', 'дочке', 'дети', 'детям', 'ребенку', 'брат', 'брату', 'сестра', 'сестре', 'семья', 'семье', 'күйеуім', 'әйелім', 'ұлым', 'қызым', 'балам', 'апам', 'отбас'] },
  { id: 'charity', name: 'Благотворительность', color: '#3E3A8C', words: ['садака', 'садақа', 'благотвор', 'пожертв', 'мечет', 'мешіт', 'қайырымдылық', 'зекет', 'закят'] },
  { id: 'gift', name: 'Подарки', color: '#E95145', words: ['подарок', 'подарк', 'той', 'цветы', 'свадьб', 'flowers', 'сыйлық'] },
  { id: 'loan', name: 'Кредиты', color: '#AF2843', words: ['кредит', 'рассрочк', 'займ', 'kaspi red', 'микрокредит', 'ипотек', 'несие'] },
  { id: 'gov', name: 'Налоги и штрафы', color: '#5B6986', words: ['налог', 'штраф', 'госпошлин', 'цон', 'взнос', 'осмс', 'egov', 'пдд', 'салық'] },
  { id: 'debt', name: 'Қарыз', color: '#CC6526', words: ['в долг', 'қарыз', 'карыз'] },
  { id: 'fee', name: 'Комиссии банка', color: '#7B5C82', words: ['комисси', 'regular charge'] },
  { id: 'withdraw', name: 'Снятие наличных', color: '#985B0B', words: ['снял', 'снятие', 'банкомат'] },
  { id: 'other', name: 'Другое', color: '#6F7A93', words: [] },
];

export const IN: Category[] = [
  { id: 'salary', name: 'Зарплата', color: '#0A6DDD', words: ['зарплат', 'аванс', 'оклад', 'жалақы'] },
  { id: 'side', name: 'Подработка', color: '#039DBB', words: ['подработк', 'фриланс', 'халтур'] },
  { id: 'stipend', name: 'Стипендия', color: '#5E2ABC', words: ['стипенди', 'шәкіртақы'] },
  { id: 'people-in', name: 'От людей', color: '#E1497A', words: [] },
  { id: 'gift-in', name: 'Подарок', color: '#E95145', words: ['подарили'] },
  { id: 'debt-in', name: 'Қарыз', color: '#CC6526', words: ['вернул', 'вернули долг'] },
  { id: 'refund', name: 'Возврат покупки', color: '#5B6986', words: ['возврат'] },
  { id: 'other-in', name: 'Другое', color: '#6F7A93', words: [] },
];
/** Категории, которые появились раньше и были переименованы */
const OLD: Record<string, string> = { clothes: 'shop' };

const ALL = new Map([...OUT, ...IN].map(c => [c.id, c]));
export const cat = (id: string): Category => ALL.get(OLD[id] ?? id) ?? ALL.get('other')!;
export const catsFor = (k: Kind) => (k === 'in' ? IN : OUT);

export const SOURCES: Record<Source, string> = { cash: 'Наличные', kaspi: 'Kaspi', halyk: 'Halyk' };

export const ruleKey = (title: string) => title.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');
/** Правило хранится отдельно для расходов и доходов: «Мама» может и получать, и присылать деньги */
export const ruleFor = (o: Pick<Op, 'title' | 'kind'>) => (o.kind === 'in' ? '+' : '') + ruleKey(o.title);
/** Деньги в долг не трата и не доход: они вернутся */
export const isDebt = (o: Pick<Op, 'cat'>) => o.cat === 'debt' || o.cat === 'debt-in';
export const personOf = (o: Pick<Op, 'title'>) => o.title.replace(/^(Перевод|Аударым):\s*/, '');

/** Человек сам написал, что трата рабочая: «такси по работе» важнее, чем слово «такси» */
const FOR_WORK = /(^|[^\p{L}])(для работы|по работе|на работу|с работы|рабоч(ая|ий|ее|ие) |в командировк|жұмысқа|жұмыс үшін)/u;
const WHOLE = /^(той|чай|свет|газ|цон|пдд|вода|курс|дом|farm|shop|store|drug|обед|gym|азс|муж|мужу|жена|жене|сын|сыну|дети|детям|брат|брату|балам|апам|ұлым|қызым|офис)$/;
const hit = (list: Category[], key: string) => list.find(c => c.words.some(w => {
  const ww = w.replace(/ё/g, 'е');
  // Короткие слова вроде «той» и «газ» не должны срабатывать внутри других слов
  return WHOLE.test(ww) ? key.split(/[^\p{L}\d]+/u).includes(ww) : new RegExp('(^|[^\\p{L}])' + ww.replace(/[^\p{L}\d ]/gu, ''), 'u').test(key);
}));

/** Категория: запомненное правило, затем известный магазин, затем слова в названии */
export function guess(title: string, rules: Record<string, string> = {}): { kind: Kind; cat: string; known: boolean } {
  const key = ruleKey(title);
  for (const [k, kind] of [[key, 'out'], ['+' + key, 'in']] as const) {
    const saved = Object.hasOwn(rules, k) ? rules[k] : undefined;
    if (saved && ALL.has(OLD[saved] ?? saved)) return { kind: IN.some(c => c.id === saved) ? 'in' : kind, cat: OLD[saved] ?? saved, known: true };
  }
  const inc = hit(IN, key);
  if (inc) return { kind: 'in', cat: inc.id, known: true };
  if (FOR_WORK.test(key)) return { kind: 'out', cat: 'work', known: true };
  const out = merchant(title)?.cat ?? hit(OUT, key)?.id ?? byWords(title);
  return { kind: 'out', cat: out ?? 'other', known: !!out };
}
