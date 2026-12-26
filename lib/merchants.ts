/**
 * Известные места: как их пишут банки → понятное название и категория.
 * Слово ищется с начала слова («маркет» найдётся в «маркетплейс», но не в «супермаркет»). Знак = впереди — только слово целиком.
 * Порядок важен: сначала более точные записи. Пустое название — оставить как в выписке.
 */
const BRANDS: [string, string, string][] = [
  // Яндекс и такси
  ['yandex.?(lavka|лавка)|яндекс.?лавк', 'Яндекс Лавка', 'food'],
  ['yandex.?(eda|еда)|яндекс.?еда', 'Яндекс Еда', 'cafe'],
  ['yandex.?plus|яндекс.?плюс|kinopoisk|кинопоиск', 'Яндекс Плюс', 'subs'],
  ['yandex.?market|яндекс.?маркет', 'Яндекс Маркет', 'shop'],
  ['yandex.?(go|taxi|drive)|яндекс.?(go|такси|драйв)|ytaxi', 'Яндекс Go', 'transport'],
  ['in.?drive|индрайв', 'inDrive', 'transport'],
  ['uber.*eats', 'Uber Eats', 'cafe'],
  ['=uber', 'Uber', 'transport'],
  ['=bolt|=bolt.eu', 'Bolt', 'transport'],
  ['такси максим|taxi maxim|maxim taxi', 'Максим', 'transport'],
  ['avtobys|автобыс', 'Avtobys', 'transport'],
  ['=onay|=онай', 'Онай', 'transport'],
  ['anytime|энитайм', 'Anytime', 'transport'],
  ['whoosh|jet sharing|самокат|samokat|scooter', '', 'transport'],
  ['tarlan|=cts|astana ?lrt|казавтожол|kazavtozhol|qazavtojol', '', 'transport'],
  // Заправки
  ['qazaq ?oil|казах ?ойл|petro ?retail|петроритейл', 'Qazaq Oil', 'transport'],
  ['helios|гелиос', 'Гелиос', 'transport'],
  ['sinooil|sino oil|синойл', 'Sinooil', 'transport'],
  ['gas ?energy|газ ?энерджи|автогаз трэйд|avtogaz', 'Gas Energy', 'transport'],
  ['=compass|новая азс', 'Compass', 'transport'],
  ['kazmunay|казмунай|=kmg|royal petrol|gazprom|газпром|=shell|energy charge', '', 'transport'],
  // Поездки
  ['=ktz|=ктж|темир ?жол|temir ?zhol|railways|жд билет|ж/д билет', 'КТЖ', 'travel'],
  ['air ?astana|fly ?arystan|=scat|qazaq ?air|pegasus air|turkish air|wizz ?air|aviata|aviasales|booking\\.com|airbnb|chocotravel|tickets\\.kz|ostrovok|trip\\.com|санатори|пансионат|(база|зона) отдыха', '', 'travel'],
  // Продукты
  ['magnum|магнум|caspian trading', 'Magnum', 'food'],
  ['=small|смолл|скиф трейд|skif trade', 'Small', 'food'],
  ['=skif|=скиф', 'Skif', 'food'],
  ['=spar|=спар|eurasian retail', 'SPAR', 'food'],
  ['galmart|гал ?март', 'Galmart', 'food'],
  ['anvar|анвар', 'Анвар', 'food'],
  ['ramstore|рамстор', 'Ramstore', 'food'],
  ['toimart|тоймарт', 'Toimart', 'food'],
  ['metro cash|метро кэш', 'Metro', 'food'],
  ['arbuz|арбуз', 'Arbuz.kz', 'food'],
  ['vkus ?mart|вкус ?март', 'Вкусмарт', 'food'],
  ['astykzhan|астык ?жан|астықжан', 'Астыкжан', 'food'],
  ['airba ?fresh', 'Airba Fresh', 'food'],
  ['=cu|cu central asia', 'CU', 'food'],
  ['a.?store|interfood|интерфуд|=dina|kalina market|carefood|grandiose|carrefour|spinney|circle k|аян маркет|=корзина|esentai gourmet|=рядом|первомайск\\S* деликатес|=беккер|=рахат|баян ?сулу|живая вода|tassay|алтын адам', '', 'food'],
  // Кафе и доставка еды
  ['wolt', 'Wolt', 'cafe'],
  ['glovo', 'Glovo', 'cafe'],
  ['chocofood|choco food', 'Chocofood', 'cafe'],
  ['=kfc', 'KFC', 'cafe'],
  ['burger ?king', 'Burger King', 'cafe'],
  ["i.?m ?kz|mc.?donald|макдональд|food solutions|=i'm", "I'M", 'cafe'],
  ['starbucks', 'Starbucks', 'cafe'],
  ['dodo|додо|hightower', 'Додо Пицца', 'cafe'],
  ["zheka|жека", "Zheka's Doner House", 'cafe'],
  ['salam ?bro|салам ?бро', 'Salam Bro', 'cafe'],
  ['bahandi|баханди', 'Bahandi', 'cafe'],
  ['coffee ?boom|кофе ?бум', 'Coffee Boom', 'cafe'],
  ['pizza ?hut', 'Pizza Hut', 'cafe'],
  ['ресторан быстр', '', 'cafe'],
  // Рестораны, куда идут посидеть, а не перекусить
  ['tanuki|тануки|del ?papa|il patio|mamma mia|navvat|navat|навват|нават|daredzhani|darejani|дареджани|=tary|=тары|sandyq|сандык|сандық|qazaq gourmet|=кишлак|=kishlak|line ?brew|лайн ?брю', '', 'rest'],
  ["popeyes|hardee|costa coffee|krispy kreme|starcoffee|zebra coffee|cinnabon|marrone ?rosso|coffeedelia|traveler|black star burger|nedelka|неделька|kaganat|каганат|lanzhou|ланьчжоу|аппарат самообслуживания|subway", '', 'cafe'],
  // Магазины
  ['ozon|озон', 'Ozon', 'shop'],
  ['wildberries|вайлдберриз|=wb', 'Wildberries', 'shop'],
  ['kaspi.?(магазин|shop|magazin)|каспи.?магазин', 'Kaspi Магазин', 'shop'],
  ['halyk ?market|халык ?маркет', 'Halyk Market', 'shop'],
  ['ali ?express', 'AliExpress', 'shop'],
  ['=temu', 'Temu', 'shop'],
  ['lamoda', 'Lamoda', 'shop'],
  ['flip\\.kz|=flip', 'Flip.kz', 'shop'],
  ['technodom|технодом', 'Технодом', 'shop'],
  ['sulpak|сулпак', 'Sulpak', 'shop'],
  ['mechta|мечта', 'Мечта', 'shop'],
  ['=alser|=алсер', 'Alser', 'shop'],
  ['fix ?price|фикс ?прайс|бест прайс', 'Fix Price', 'shop'],
  ['детский мир|detskiy mir|detmir', 'Детский мир', 'shop'],
  ["duty ?free|pinduoduo|taobao|poizon|белый ветер|=shop\\.kz|=dns|istore|ispace|xiaomi|=samsung|=zara|pull ?& ?bear|bershka|stradivarius|massimo dutti|lc ?waikiki|defacto|de facto|koton|h ?& ?m|uniqlo|adidas|=nike|=puma|sportmaster|спортмастер|o'?stin|gloria jeans|глория джинс|new yorker|=colin|marwin|meloman|меломан|miniso|=flo|intertop|=olx|=kari|=ecco|viled|kazpost|qazpost|казпочт|қазпошта|cdek|сдэк|teez", '', 'shop'],
  // Дом
  ['leroy|леруа|=ikea|=икеа|=hoff|=jysk|=zeta|строймарт|12 месяцев', '', 'home'],
  ['алсеко|alseco|алматыэнерго|астанаэнерго|энергосбыт|казтрансгаз|қазақгаз|qazaqgaz|=осмд|=оси|=кск|=ерц|=ивц|водоканал|теплос|алматы су|астана су|су арнасы|коммунал|тартып|квартплат|тазалык|тазалық', '', 'home'],
  ['krisha|крыша', 'Krisha.kz', 'home'],
  // Связь
  ['beeline ?tv', 'Beeline TV', 'subs'],
  ['beeline|билайн', 'Beeline', 'phone'],
  ['tele ?2|теле ?2|=altel|=алтел', 'Tele2 / Altel', 'phone'],
  ['kcell|=activ|=актив', 'Kcell / activ', 'phone'],
  ['kazakhtelecom|казахтелеком|қазақтелеком|telecom\\.kz|idnet', 'Казахтелеком', 'phone'],
  ['=izi|vodafone|=orange|alma ?tv|алма ?тв|otau ?tv|transtelecom|транстелеком', '', 'phone'],
  // Здоровье
  ['europharma|еврофарма|акниет|ak ?niet', 'Europharma', 'health'],
  ['biosfera|биосфера|казахстанский фармацевтический', 'Биосфера', 'health'],
  ['zerde|зерде', 'Зерде', 'health'],
  ['rauza|рауза', 'Рауза-АДЕ', 'health'],
  ['садыхан|sadykhan|sadyhan', 'Садыхан', 'health'],
  ['гиппократ|gippokrat|hippocrat', 'Гиппократ', 'health'],
  ['долголет|мурат фарм|дж[иі]энка|=jnk|olymp|олимп|invivo|инвиво|=kdl|=кдл|=sema|медикер|mediker|medicker|emirmed|эмирмед|on clinic|интертич|interteach', '', 'health'],
  // Спорт и красота
  ['invictus|инвиктус', 'Invictus', 'beauty'],
  ['=1 ?fit', '1Fit', 'beauty'],
  ["world ?class|gold(en)? ?apple|золотое яблоко|=frans|л'?этуаль|letoile|sephora|yves rocher|oriflame|faberlic|mon ?amie|french ?house", '', 'beauty'],
  // Развлечения и ставки
  ['chaplin|чаплин|kinopark|кинопарк|kino\\.kz|cinemax|ticketon|тикетон|arman ?(3d|cinema)|арман 3d|kinoplex|киноплекс|lumiera|люмьера|kidz|playstation|=steam|steam ?games|steampowered|roblox|supercell|=pubg|epic games|xbox|nintendo|faceit|shymbulak|шымбулак|medeu|=медеу', '', 'fun'],
  ['1x ?bet|olimpbet|олимпбет|fonbet|фонбет|parimatch|париматч|tennisi|pin.?up|=ubet|букмекер|casino|казино', '', 'fun'],
  // Подписки
  ['netflix', 'Netflix', 'subs'],
  ['spotify', 'Spotify', 'subs'],
  ['apple\\.com|itunes|app ?store|=apple', 'Apple', 'subs'],
  ['youtube', 'YouTube Premium', 'subs'],
  ['facebk|facebook ?ads|meta ?ads|google ?\\*? ?ads|tiktok ?ads|yandex ?direct|яндекс ?директ', '', 'work'],
  ['=hh\\.kz|headhunter', '', 'work'],
  ['google', 'Google', 'subs'],
  ['openai|chatgpt', 'ChatGPT', 'subs'],
  ['claude|anthropic', 'Claude', 'subs'],
  ['telegram', 'Telegram Premium', 'subs'],
  ['zoom\\.us', 'Zoom', 'subs'],
  ['icloud|adobe|canva|figma|notion|paddle|=ivi|=okko|megogo|microsoft|github|jetbrains|midjourney|perplexity|cursor ai|dropbox|nordvpn|=vpn|litres|литрес|bookmate|storytel|tinder|patreon|deezer', '', 'subs'],
  // Учёба
  ['udemy|coursera|stepik|skillbox|skyeng|preply|duolingo|almau|=kimep|=кимэп|=kbtu|=кбту|satbayev|=narxoz|=нархоз|=казну|=kaznu|=iitu|=муит|=aitu|=sdu|=ену|kundelik|күнделік|itstep|it step', '', 'study'],
  // Кредиты и государство
  ['kaspi ?(red|кредит)|рассрочк|погашени|кредит|solva|creditum|homecredit|home credit|ломбард|lombard|=мфо|=mfo|займер|=tengo|=koke|moneyman|onecredit|несие', '', 'loan'],
  ['штраф|налог|салық|госпошл|egov|e-gov|взнос|отчислен|=осмс|=пдд|=қмжк|=цон|нотариус|notarius', '', 'gov'],
];

/** Слова, по которым понятно, чем занимается место, даже если это неизвестное ИП. Пишут их и кириллицей, и латиницей. */
const WORDS: [string, string][] = [
  ['work', 'коворкинг|kovorking|co-?working|спец ?одежд|spec ?odezhd|визитк|=реклам|рекламн|=reklama|бухгалтер|buhgalter'],
  // Сначала то, что иначе спуталось бы с более общим словом
  ['study', 'автошкол|avtoshkol|канцтовар|канцеляр|=канц|kanctovar|=copy|копи-?центр|ксерокс|типограф|распечат'],
  ['shop', 'зоомаг|зоотовар|zoomag|=pet ?shop|детск\\S* (одежд|товар|магазин)|chehol|чехл|запчаст\\S* для телефон'],
  ['transport', 'автомойк|avtomoika|avtomoyka|car ?wash|=мойка|=moika|=moyka|шиномонтаж|вулканизац|vulkaniz|запчаст|zapchast|автосервис|avtoservis|auto ?parts|=сто|=азс|=азк|=агзс|=azs|бензин|benzin|жанар ?май|zhanarmai|petrol|=fuel|=oil|парковк|parking|aparking|паркинг|такси|taxi|=taksi|автобус|автовокзал|оплата проезда|зарядк|=metro|=метро|автостоянк|стоянка|kolesa|колеса|edrive|electro ?drive'],
  ['fun', 'аквапарк|aquapark|кинотеатр|cinema|=kino|=кино|караоке|karaoke|боулинг|bowling|бильярд|billiard|=квест|=quest|аттракцион|батут|=batut|каток|музей|museum|театр|teatr|theat|=цирк|зоопарк|концерт|компьютерный клуб|=cyber|кибер ?клуб|game ?(club|zone|center)|игров|playground|ticket'],
  ['health', 'аптек|apteka|аптечн|дәріхан|дарихан|darihana|darikhana|фармац|фарм|farm(?!er)|pharm|drug ?store|стомат|stomat|=дент|dental|=dent|клиник|klinik|clinic|мед.?центр|med.?cent|медицин|medical|лаборатор|оптика|=optika|optic|линзы|больниц|поликлиник|емхана|аурухана|=узи|=мрт|\\p{L}+олог(?!\\p{L})|терапевт|ортодонт|=врач|=doctor|=doktor|массаж|massage'],
  ['beauty', 'fitness|фитнес|=gym|тренаж|спортзал|спорткомплекс|спорт ?клуб|sport ?club|бассейн|=yoga|=йога|pilates|пилатес|crossfit|boxing|=бокс|barber|барбер|парикмахер|шаштараз|shashtaraz|салон|salon|beauty|=nails?|маникюр|manikur|=brow|=бров|=lash|ресниц|космет|cosmet|kosmet|=spa|=спа|эпиляц|epil|=laser|стрижк|=fit|спорткешен|спорт кешені|\\S+ спорт кешені'],
  ['market', 'базар|bazar|=рынок|=rynok|барахолк|baraholk|овощ|ovosh|фрукт|frukt|зелен.*bazar|алтын ?орда|altyn ?orda'],
  ['rest', 'ресторан|restaur|restoran|мейрамхана|meiramkhana|meiramhana|=resto|=ресто|стейк|steak|гастро(бар|паб)|gastro(bar|pub)|трат+ория|trattoria'],
  ['cafe', 'кофе|coffe|=kofe|cofe|кафе|cafe|=kafe|café|донер|дөнер|doner|donar|шаурм|шаверм|shaurma|shawarma|шашлы|shashly|кебаб|kebab|самса|samsa|самсы|тандыр|tandyr|tandir|лагман|lagman|=плов|=plov|=osh|бешбармак|столов|stolov|асхана|askhana|ashana|ashkana|чайхана|chaikhan|chayhan|=bistro|=бистро|=буфет|=buffet|=grill|=гриль|=bbq|пицц|pizza|picca|бургер|burger|суши|sushi|=roll|=роллы|=wok|=вок|ramen|рамен|=poke|пельмен|=манты|=manty|чикен|chicken|крылышк|хот-?дог|hot-?dog|сэндвич|sandwich|пекарн|pekarn|bakery|bakers?hop|бакершоп|кондитер|konditer|=cake|=торты|пончик|donut|морожен|ice ?cream|=gelato|чайная|bubble ?tea|=tea|=бар|=bar|=паб|=pub|=lounge|кальян|hookah|фудкорт|food ?court|=кухня|kitchen|=kuhnya|асуй|вендинг|vending|обед|завтрак|ужин|=чай|питание'],
  ['food', 'продукт|produkt|азық|азык|azyk|супермаркет|supermarket|минимаркет|мини-?маркет|mini-?market|minimarket|маркет|market|гастроном|gastronom|=дүкен|=дукен|=duken|dukeni|дүкені|=магазин|=magazin|бакале|мясо|мясн|myaso|=ет|колбас|рыбн|=рыба|молоч|молоко|=хлеб|=нан|=nan|=вода|=water|=пиво|пивн|=mart|=beer|=wine|винотек|алкомаркет|=alco|сладост|сухофрукт|=food|=foods|ferma|=ферма|эко ?продукт'],
  ['home', 'мебел|mebel|жиһаз|стройматериал|строй ?двор|=строй|=stroy|=stroi|стройт|хозтовар|хозмаг|=хоз|сантехник|santeh|=ковры|текстиль|tekstil|textile|светильник|электротовар|=ключи|=kluchi|=обои|аренда|=rent|=arenda|пәтер|квартир|химчистк|himchist|прачечн|laundry|клининг|cleaning|=ксск|ремонт|посуд'],
  ['charity', 'благотвор|blagotvor|қайырымдылық|charity|мешіт|meshit|мечет|mechet|садақа|садака|sadaka|sadaqa|пожертв|зекет|закят|zakat'],
  ['gift', 'цвет(ы|оч|ов)|cvet(y|i|oc)|tsvet|flower|=flora|букет|buket|гүл|=gul|=gulder|подарк|podark|сувенир|suvenir|=gift|сыйлық|=toi|=той|банкет'],
  ['shop', 'одежд|odezhd|киім|=kiim|обув|obuv|аяқ ?киім|джинс|=jeans|бутик|butik|boutique|трикотаж|ювелир|juvelir|jewel|игрушк|igrushk|=toys|ойыншық|электроник|elektronik|electron|=gsm|=mobile|телефон|техник|tehnik|=shop|=store|=mag|=sport|парфюм|parfum|fashion|=mall|=iqos|табак|tobacco|vape|вейп|ателье|atelie|=сумки|аксессуар'],
  ['study', 'универ|univer|college|колледж|kolledzh|лицей|гимназ|школ|shkol|school|мектеп|mektep|=academy|академи|akademi|детский ?сад|садик|балабақш|balabaksh|balabaqsh|репетитор|=курсы|=courses|=ielts|english|образоват|оқу|книжн|=книги|кітап|=kitap|=books?'],
  ['travel', 'отель|=otel|гостиниц|gostinic|hotel|hostel|хостел|қонақ ?үй|авиа|=avia|airlines|airport|аэропорт|=travel|=трэвел|туризм|=tour|=тур|турагент'],
  ['phone', 'интернет ?провайдер|=internet|=интернет|=связь|байланыс'],
];

const boundary = '[\\p{L}\\d]';
const compile = (s: string) => {
  // Делим только по внешним «|»: внутри скобок они остаются частью записи
  const parts: string[] = []; let depth = 0, cur = '';
  for (const c of s) { if (c === '(') depth++; if (c === ')') depth--; if (c === '|' && !depth) { parts.push(cur); cur = ''; } else cur += c; }
  parts.push(cur);
  return new RegExp(`(?<!${boundary})(?:${parts.map(p => (p[0] === '=' ? `(?:${p.slice(1)})(?!${boundary})` : p)).join('|')})`, 'iu');
};
const LIST = BRANDS.map(([w, title, c]) => [compile(w), title, c] as const);
const KEYS = WORDS.map(([c, w]) => [compile(w), c] as const);
/** «Супермаркет Айгерим» и «Aigerim market» отличаются только порядком слов, а слитное «Zhanamarket» видно по концу слова */
const TAIL: [RegExp, string][] = [
  [/(маркет|market|[a-z]mart|[а-я]март|superma|азық-түлік|продукты)(?![\p{L}])/iu, 'food'], [/(кафе|cafe|coffee|кофе|doner|донер|burger|бургер|pizza|sushi|restaurant)(?![\p{L}])/iu, 'cafe'], [/(фарм|pharm|farma|фарма)(?![\p{L}])/iu, 'health'], [/(мебель|mebel|строй|stroy)(?![\p{L}])/iu, 'home'],
];
export const LEGAL = /^(ип|тоо|ао|жшс|жк|кх|пк|ак|ip|too|llp|jsc|ie|chp|чп|ооо)[\s."«]+/i;

export function merchant(raw: string): { title: string; cat: string } | null {
  const m = LIST.find(([re]) => re.test(raw));
  return m ? { title: m[1] || tidy(raw), cat: m[2] } : null;
}
/** Категория по словам в названии: «ИП Tandyr Nan» → кафе. Имя человека ничего не подскажет. */
export function byWords(raw: string): string | null {
  const s = raw.replace(LEGAL, ' ').replace(/[_*]+/g, ' ');
  return KEYS.find(([re]) => re.test(s))?.[1] ?? TAIL.find(([re]) => re.test(s))?.[1] ?? null;
}

/** «IP ASSAN 1234 ALMATY KZ» → «IP Assan»: убираем номера касс и город, громкие буквы делаем обычными */
export function tidy(raw: string, old = false): string {
  // Внутри кавычек и после точки ничего не вырезаем: «ТОО "JSI.KZ"» — это название целиком. old повторяет прежнее поведение, оно нужно, чтобы поправить уже сохранённые названия
  const cut = (x: string) => x.replace(old ? /\b(ALMATY|ASTANA|NUR-?SULTAN|SHYMKENT|KARAGANDA|AKTOBE|KAZ|KZ|KAZAKHSTAN)\b/g : /(?<![.\w-])(ALMATY|ASTANA|NUR-?SULTAN|SHYMKENT|KARAGANDA|AKTOBE|KAZ|KZ|KAZAKHSTAN)\b/g, ' ').replace(/\b(KASSA|KASS|POS)\b[\s-]*\d*/gi, ' ').replace(/[*_]+/g, ' ').replace(/\s\d{3,}(?=\s|$)/g, ' ');
  const flat = raw.replace(/\s+/g, ' ');
  let s = (old ? cut(flat) : flat.split(/(["«“][^"»”]+["»”])/).map((x, i) => (i % 2 ? x : cut(x))).join('')).replace(/\s+/g, ' ').replace(/^[\s.,-]+|[\s,-]+$/g, '').trim();
  if (!s) s = raw.trim();
  if (s.length > 40 && s.indexOf('. ') > 3) s = s.slice(0, s.indexOf('. '));
  if (/\p{Lu}{4}/u.test(s) && !/\p{Ll}/u.test(s.replace(/^(ИП|ТОО|IP|TOO)\s/, '')))
    s = s.split(' ').map(w => (/^(ИП|ТОО|АО|ЖК|ТРЦ|IP|TOO|JSC|LLP|ЖШС|ЖК)$/.test(w) || w.length < 3 ? w : w.replace(/\p{L}+/gu, x => x[0] + x.slice(1).toLowerCase()))).join(' ');
  return s.slice(0, 60);
}
