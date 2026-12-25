import type { Kind, Source } from './types.ts';

export interface Category { id: string; name: string; color: string; words: string[] }

export const OUT: Category[] = [
  { id: 'food', name: 'Продукты', color: '#0A6E96', words: ['magnum', 'магнум', 'small', 'смолл', 'galmart', 'анвар', 'продукт', 'хлеб', 'молоко', 'мясо', 'магазин', 'супермаркет', 'вода'] },
  { id: 'cafe', name: 'Кафе', color: '#D99A0B', words: ['кафе', 'кофе', 'обед', 'ужин', 'завтрак', 'шаурма', 'донер', 'пицц', 'бургер', 'столов', 'ресторан', 'суши', 'чай', 'капучино', 'латте'] },
  { id: 'transport', name: 'Транспорт', color: '#1C8C5A', words: ['такси', 'яндекс go', 'indrive', 'индрайв', 'автобус', 'метро', 'бензин', 'заправк', 'азс', 'парковк', 'onay', 'онай', 'проезд', 'поезд'] },
  { id: 'market', name: 'Рынок', color: '#B4602B', words: ['базар', 'рынок', 'барахолк', 'фрукт', 'овощ'] },
  { id: 'health', name: 'Здоровье', color: '#C2414A', words: ['аптек', 'лекарств', 'врач', 'стоматолог', 'анализ', 'клиник', 'витамин'] },
  { id: 'home', name: 'Дом', color: '#4C6A8A', words: ['аренда', 'квартир', 'коммунал', 'алсеко', 'свет', 'мебель', 'хозтовар', 'ремонт'] },
  { id: 'phone', name: 'Связь', color: '#2B9DB8', words: ['beeline', 'билайн', 'tele2', 'теле2', 'activ', 'актив', 'kcell', 'altel', 'интернет', 'связь', 'казахтелеком'] },
  { id: 'fun', name: 'Развлечения', color: '#D45C96', words: ['кино', 'netflix', 'spotify', 'игр', 'концерт', 'боулинг', 'подписк', 'театр'] },
  { id: 'clothes', name: 'Одежда', color: '#6B8E23', words: ['одежд', 'обувь', 'кроссовк', 'куртк', 'джинс', 'футболк', 'zara'] },
  { id: 'study', name: 'Учёба', color: '#3F51B5', words: ['книг', 'учёб', 'учеб', 'курс', 'универ', 'тетрад', 'распечатк', 'репетитор'] },
  { id: 'transfer', name: 'Переводы', color: '#8A5CD6', words: ['перевод', 'перевел', 'перевёл'] },
  { id: 'gift', name: 'Подарки', color: '#E07A3F', words: ['подарок', 'подарк', 'той', 'цветы', 'свадьб'] },
  { id: 'other', name: 'Другое', color: '#7A8CA0', words: [] },
];

export const IN: Category[] = [
  { id: 'salary', name: 'Зарплата', color: '#1C8C5A', words: ['зарплат', 'аванс', 'оклад'] },
  { id: 'side', name: 'Подработка', color: '#0A6E96', words: ['подработк', 'фриланс', 'халтур'] },
  { id: 'stipend', name: 'Стипендия', color: '#8A5CD6', words: ['стипенди'] },
  { id: 'gift-in', name: 'Подарок', color: '#D99A0B', words: ['подарили'] },
  { id: 'debt-in', name: 'Возврат долга', color: '#2B9DB8', words: ['вернул', 'возврат'] },
  { id: 'other-in', name: 'Другое', color: '#7A8CA0', words: [] },
];

const ALL = new Map([...OUT, ...IN].map(c => [c.id, c]));
export const cat = (id: string): Category => ALL.get(id) ?? ALL.get('other')!;
export const catsFor = (k: Kind) => (k === 'in' ? IN : OUT);

export const SOURCES: Record<Source, string> = { cash: 'Наличные', kaspi: 'Kaspi', halyk: 'Halyk' };

export const ruleKey = (title: string) => title.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');

/** Категория по запомненному правилу, затем по словам. Слово должно начинаться с начала слова в тексте. */
export function guess(title: string, rules: Record<string, string> = {}): { kind: Kind; cat: string; known: boolean } {
  const key = ruleKey(title);
  const saved = Object.hasOwn(rules, key) ? rules[key] : undefined;
  if (saved && ALL.has(saved)) return { kind: IN.some(c => c.id === saved) ? 'in' : 'out', cat: saved, known: true };
  const hit = (list: Category[]) => list.find(c => c.words.some(w => {
    const ww = w.replace(/ё/g, 'е');
    // «той», «чай», «свет», «игр» не должны срабатывать внутри других слов
    return ww.length <= 4 ? key.split(/[^\p{L}\d]+/u).some(x => (ww === 'игр' ? x.startsWith(ww) : x === ww)) : (' ' + key).includes(' ' + ww);
  }));
  const inc = hit(IN);
  if (inc) return { kind: 'in', cat: inc.id, known: true };
  const out = hit(OUT);
  return { kind: 'out', cat: out?.id ?? 'other', known: !!out };
}
