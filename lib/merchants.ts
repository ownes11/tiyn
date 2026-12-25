/**
 * Известные места: как их пишут банки → понятное название и категория.
 * Порядок важен: сначала более точные записи. Пустое название — оставить как в выписке.
 */
const LIST: [RegExp, string, string][] = [
  [/magnum|магнум/i, 'Magnum', 'food'],
  [/yandex.?(lavka|лавка)|яндекс.?лавк/i, 'Яндекс Лавка', 'food'],
  [/yandex.?(eda|еда)|яндекс.?еда/i, 'Яндекс Еда', 'cafe'],
  [/yandex.?plus|яндекс.?плюс|kinopoisk|кинопоиск/i, 'Яндекс Плюс', 'subs'],
  [/yandex.?market|яндекс.?маркет/i, 'Яндекс Маркет', 'shop'],
  [/yandex.?(go|taxi|drive)|яндекс.?(go|такси)|ytaxi/i, 'Яндекс Go', 'transport'],
  [/in.?drive|индрайв/i, 'inDrive', 'transport'],
  [/uber.*eats/i, 'Uber Eats', 'cafe'],
  [/\buber\b/i, 'Uber', 'transport'],
  [/avtobys|автобыс/i, 'Avtobys', 'transport'],
  [/\bonay\b|онай/i, 'Онай', 'transport'],
  [/tarlan|оплата проезда|\bcts\b|astana ?lrt/i, '', 'transport'],
  [/парковк|parking/i, '', 'transport'],
  [/qazaq ?oil|казах ?ойл/i, 'Qazaq Oil', 'transport'],
  [/helios|гелиос/i, 'Гелиос', 'transport'],
  [/sinooil|синойл|kazmunay|казмунай|\bkmg\b|royal petrol|energy charge/i, '', 'transport'],
  [/anytime|энитайм/i, 'Anytime', 'transport'],
  [/\bktz\b|темир ?жолы|temir ?zholy|railways/i, '', 'travel'],
  [/air ?astana|fly ?arystan|scat|aviata|aviasales|booking\.com|airbnb|chocotravel|tickets\.kz|ostrovok/i, '', 'travel'],
  [/duty ?free/i, 'Duty Free', 'shop'],
  [/small(\s|$|\W)|смолл/i, 'Small', 'food'],
  [/galmart|гал ?март/i, 'Galmart', 'food'],
  [/anvar|анвар/i, 'Анвар', 'food'],
  [/ramstore|рамстор/i, 'Ramstore', 'food'],
  [/toimart|тоймарт/i, 'Toimart', 'food'],
  [/\bmetro cash|метро кэш/i, 'Metro', 'food'],
  [/arbuz(\.kz)?|арбуз/i, 'Arbuz.kz', 'food'],
  [/vkus ?mart|вкус ?март/i, 'Вкусмарт', 'food'],
  [/a.?store|astykzhan|астыкжан|interfood|интерфуд|dina(\s|$)|kalina market|мини.?маркет|mini.?market|minimarket|живая вода|carrefour|fix ?price/i, '', 'food'],
  [/zelen.*bazar|зел[её]н\S* базар|алтын орда|altyn orda/i, '', 'market'],
  [/wolt/i, 'Wolt', 'cafe'],
  [/glovo/i, 'Glovo', 'cafe'],
  [/chocofood|choco food/i, 'Chocofood', 'cafe'],
  [/kfc/i, 'KFC', 'cafe'],
  [/burger ?king/i, 'Burger King', 'cafe'],
  [/i.?m ?kz|mc ?donald|макдональд/i, "I'M", 'cafe'],
  [/starbucks/i, 'Starbucks', 'cafe'],
  [/dodo|додо/i, 'Додо Пицца', 'cafe'],
  [/popeyes|hardee|salam ?bro|bahandi|coffee ?boom|starcoffee|zebra|cinnabon|tanuki|del ?papa|kitchenette|аппарат самообслуживания|кофейн/i, '', 'cafe'],
  [/ozon/i, 'Ozon', 'shop'],
  [/wildberries|вайлдберриз|\bwb\b/i, 'Wildberries', 'shop'],
  [/kaspi.?(магазин|shop|magazin)|каспи.?магазин/i, 'Kaspi Магазин', 'shop'],
  [/ali ?express/i, 'AliExpress', 'shop'],
  [/temu/i, 'Temu', 'shop'],
  [/lamoda/i, 'Lamoda', 'shop'],
  [/pinduoduo|taobao|poizon/i, '', 'shop'],
  [/technodom|технодом/i, 'Технодом', 'shop'],
  [/sulpak|сулпак/i, 'Sulpak', 'shop'],
  [/mechta|мечта/i, 'Мечта', 'shop'],
  [/\bzara\b|pull ?& ?bear|bershka|stradivarius|massimo|lc ?waikiki|defacto|koton|h ?& ?m|uniqlo|adidas|nike|sportmaster|спортмастер|marwin|meloman|меломан|miniso|flo(\s|$)|intertop|olx/i, '', 'shop'],
  [/leroy|леруа|ikea|hoff|zeta|строймарт|12 месяцев/i, '', 'home'],
  [/алсеко|alseco|алматыэнерго|астанаэнерго|энергосбыт|казтрансгаз|qazaqgaz|\bосмд\b|\bоси\b|\bпт\s|ерц|ивц|водоканал|теплос|коммунал/i, '', 'home'],
  [/krisha|крыша/i, 'Krisha.kz', 'home'],
  [/beeline|билайн/i, 'Beeline', 'phone'],
  [/tele ?2|теле2|altel|алтел/i, 'Tele2 / Altel', 'phone'],
  [/kcell|activ(\s|$)|актив(\s|$)/i, 'Kcell / activ', 'phone'],
  [/kazakhtelecom|казахтелеком|telecom\.kz|idnet/i, 'Казахтелеком', 'phone'],
  [/izi(\s|$)|vodafone|orange/i, '', 'phone'],
  [/europharma|еврофарма/i, 'Europharma', 'health'],
  [/biosfera|биосфера|садыхан|sadykhan|аптек|apteka|pharm|дәріхана|drug ?store|olymp|олимп|invivo|инвиво|\bkdl\b|sema|медикер|mediker|dental|стомат|клиник|clinic|медицин/i, '', 'health'],
  [/invictus/i, 'Invictus', 'beauty'],
  [/world ?class|fitness|фитнес|barber|барбер|beauty|салон|nails|gold ?apple|золотое яблоко|frans|л'?этуаль|letoile|sephora/i, '', 'beauty'],
  [/chaplin|чаплин|kinopark|кинопарк|kino\.kz|cinemax|ticketon|тикетон|arman 3d|kidz|playstation|steam|roblox|supercell|pubg/i, '', 'fun'],
  [/netflix/i, 'Netflix', 'subs'],
  [/spotify/i, 'Spotify', 'subs'],
  [/apple\.com|itunes|app ?store/i, 'Apple', 'subs'],
  [/google ?(play|one|storage|\*)|google/i, 'Google', 'subs'],
  [/youtube/i, 'YouTube Premium', 'subs'],
  [/openai|chatgpt/i, 'ChatGPT', 'subs'],
  [/claude|anthropic/i, 'Claude', 'subs'],
  [/telegram/i, 'Telegram Premium', 'subs'],
  [/zoom\.us/i, 'Zoom', 'subs'],
  [/icloud|adobe|canva|figma|notion|paddle|ivi|okko|megogo|beeline ?tv/i, '', 'subs'],
  [/udemy|coursera|skillbox|skyeng|университет|university|школа|школ|school|детский сад|kundelik|күнделік/i, '', 'study'],
  [/штраф|налог|госпошл|egov|e-gov|взнос|отчислен|осмс|\bпдд\b|қмжк|цон/i, '', 'gov'],
  [/kaspi ?(red|кредит)|рассрочк|погашени|кредит|solva|creditum|homecredit|home credit/i, '', 'loan'],
];

export function merchant(raw: string): { title: string; cat: string } | null {
  const m = LIST.find(([re]) => re.test(raw));
  return m ? { title: m[1] || tidy(raw), cat: m[2] } : null;
}

/** «IP ASSAN 1234 ALMATY KZ» → «IP Assan»: убираем номера касс и город, громкие буквы делаем обычными */
export function tidy(raw: string): string {
  let s = raw.replace(/\s+/g, ' ').replace(/\b(ALMATY|ASTANA|NUR-?SULTAN|SHYMKENT|KARAGANDA|AKTOBE|KAZ|KZ|KAZAKHSTAN)\b/g, ' ').replace(/\b(KASSA|KASS|POS)\b[\s-]*\d*/gi, ' ').replace(/[*_]+/g, ' ').replace(/\s\d{3,}(?=\s|$)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s.,-]+|[\s,-]+$/g, '').trim();
  if (!s) s = raw.trim();
  if (s.length > 40 && s.indexOf('. ') > 3) s = s.slice(0, s.indexOf('. '));
  if (/\p{Lu}{4}/u.test(s) && !/\p{Ll}/u.test(s.replace(/^(ИП|ТОО|IP|TOO)\s/, '')))
    s = s.split(' ').map(w => (/^(ИП|ТОО|АО|ЖК|ТРЦ|IP|TOO|JSC|LLP|ЖШС|ЖК)$/.test(w) || w.length < 3 ? w : w.replace(/\p{L}+/gu, x => x[0] + x.slice(1).toLowerCase()))).join(' ');
  return s.slice(0, 60);
}
