import type { Kind, Op, Source } from './types.ts';
import { byWords, merchant } from './merchants.ts';

export interface Category { id: string; name: string; color: string; words: string[] }

export const OUT: Category[] = [
  { id: 'food', name: 'Продукты', color: '#0A6E96', words: ['продукт', 'хлеб', 'молоко', 'мясо', 'магазин', 'супермаркет', 'маркет', 'minimarket', 'market', 'supermarket', 'gastronom', 'гастроном', 'вода', 'азық'] },
  { id: 'cafe', name: 'Кафе', color: '#D99A0B', words: ['кафе', 'кофе', 'обед', 'ужин', 'завтрак', 'шаурма', 'донер', 'пицц', 'бургер', 'столов', 'ресторан', 'суши', 'чай', 'капучино', 'латте', 'питани', 'пекарн', 'coffee', 'cafe', 'restaur', 'burger', 'pizza', 'doner', 'sushi', 'bakery', 'kitchen', 'bistro', 'lounge', 'түскі ас'] },
  { id: 'transport', name: 'Транспорт', color: '#1C8C5A', words: ['такси', 'автобус', 'метро', 'бензин', 'заправк', 'азс', 'парковк', 'проезд', 'поезд', 'taxi', 'parking', 'petrol', 'зарядк', 'автомойк', 'жанармай'] },
  { id: 'market', name: 'Рынок', color: '#B4602B', words: ['базар', 'рынок', 'барахолк', 'фрукт', 'овощ', 'bazar'] },
  { id: 'shop', name: 'Покупки', color: '#6B8E23', words: ['одежд', 'обувь', 'кроссовк', 'куртк', 'джинс', 'футболк', 'техник', 'electronics', 'shop', 'store', 'boutique', 'бутик', 'киім'] },
  { id: 'home', name: 'Дом', color: '#4C6A8A', words: ['аренда', 'квартир', 'коммунал', 'коммуналь', 'свет', 'мебель', 'хозтовар', 'ремонт', 'осмд', 'осенерго', 'энерго', 'водоканал', 'газ', 'пәтер'] },
  { id: 'phone', name: 'Связь', color: '#2B9DB8', words: ['интернет', 'связь', 'байланыс', 'мобильн'] },
  { id: 'health', name: 'Здоровье', color: '#C2414A', words: ['аптек', 'лекарств', 'врач', 'стоматолог', 'анализ', 'клиник', 'витамин', 'медицин', 'медцентр', 'pharm', 'farm', 'drug', 'clinic', 'dental', 'дәрі', 'дәріхана', 'больниц'] },
  { id: 'beauty', name: 'Красота и спорт', color: '#D45C96', words: ['салон', 'барбер', 'парикмахер', 'маникюр', 'фитнес', 'спортзал', 'тренаж', 'barber', 'beauty', 'fitness', 'gym', 'салон красоты', 'косметик'] },
  { id: 'fun', name: 'Развлечения', color: '#9C4FB0', words: ['кино', 'игр', 'концерт', 'боулинг', 'театр', 'cinema', 'ticket', 'билет', 'караоке', 'kidz'] },
  { id: 'subs', name: 'Подписки', color: '#5B6BD6', words: ['подписк', 'subscription', 'жазылым'] },
  { id: 'study', name: 'Учёба', color: '#3F51B5', words: ['книг', 'учёб', 'учеб', 'курс', 'универ', 'тетрад', 'распечатк', 'репетитор', 'школ', 'детский сад', 'образован', 'college', 'university', 'оқу'] },
  { id: 'travel', name: 'Поездки', color: '#138D90', words: ['отель', 'гостиниц', 'авиабилет', 'hotel', 'hostel', 'airlines', 'avia', 'туризм'] },
  { id: 'transfer', name: 'Переводы', color: '#8A5CD6', words: ['перевод', 'перевел', 'перевёл', 'аударым'] },
  { id: 'family', name: 'Семья', color: '#B07CC6', words: ['мама', 'маме', 'папа', 'папе', 'анам', 'әкем', 'родител'] },
  { id: 'gift', name: 'Подарки', color: '#E07A3F', words: ['подарок', 'подарк', 'той', 'цветы', 'свадьб', 'flowers', 'сыйлық'] },
  { id: 'loan', name: 'Кредиты', color: '#8B3A3A', words: ['кредит', 'рассрочк', 'займ', 'kaspi red', 'микрокредит', 'ипотек', 'несие'] },
  { id: 'gov', name: 'Налоги и штрафы', color: '#5F6B7A', words: ['налог', 'штраф', 'госпошлин', 'цон', 'взнос', 'осмс', 'egov', 'пдд', 'салық'] },
  { id: 'debt', name: 'Қарыз', color: '#6D7F2E', words: ['в долг', 'қарыз', 'карыз'] },
  { id: 'fee', name: 'Комиссии банка', color: '#A0522D', words: ['комисси', 'regular charge'] },
  { id: 'withdraw', name: 'Снятие наличных', color: '#B8860B', words: ['снял', 'снятие', 'банкомат'] },
  { id: 'other', name: 'Другое', color: '#7A8CA0', words: [] },
];

export const IN: Category[] = [
  { id: 'salary', name: 'Зарплата', color: '#1C8C5A', words: ['зарплат', 'аванс', 'оклад', 'жалақы'] },
  { id: 'side', name: 'Подработка', color: '#0A6E96', words: ['подработк', 'фриланс', 'халтур'] },
  { id: 'stipend', name: 'Стипендия', color: '#8A5CD6', words: ['стипенди', 'шәкіртақы'] },
  { id: 'people-in', name: 'От людей', color: '#B07CC6', words: [] },
  { id: 'gift-in', name: 'Подарок', color: '#D99A0B', words: ['подарили'] },
  { id: 'debt-in', name: 'Қарыз', color: '#2B9DB8', words: ['вернул', 'вернули долг'] },
  { id: 'refund', name: 'Возврат покупки', color: '#4C6A8A', words: ['возврат'] },
  { id: 'other-in', name: 'Другое', color: '#7A8CA0', words: [] },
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

const WHOLE = /^(той|чай|свет|газ|цон|пдд|вода|курс|дом|farm|shop|store|drug|обед|gym|азс)$/;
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
  const out = merchant(title)?.cat ?? hit(OUT, key)?.id ?? byWords(title);
  return { kind: 'out', cat: out ?? 'other', known: !!out };
}
