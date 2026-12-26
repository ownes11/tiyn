export type Kind = 'out' | 'in';
export type Source = 'cash' | 'kaspi' | 'halyk';
/** Почему операция не считается ни доходом, ни расходом */
export type Own = 'own' | 'loan' | 'cashin' | 'refund';

export interface Item { name: string; sum: number }
export interface Op {
  id: string;
  kind: Kind;
  title: string;
  /** Тенге, всегда больше нуля. Направление задаёт kind. */
  amount: number;
  cat: string;
  source: Source;
  /** Местная дата YYYY-MM-DD */
  date: string;
  note: string;
  /** Не учитывать в аналитике и лимитах */
  excluded: boolean;
  createdAt: number;
  demo?: boolean;
  own?: Own;
  /** Выписка, из которой пришла операция */
  stmt?: string;
  /** Описание из выписки как есть */
  raw?: string;
  /** Сумма в другой валюте: «15 USD» */
  orig?: string;
  /** Позиции чека */
  items?: Item[];
  /** Ссылка из QR-кода чека */
  url?: string;
  /** Снятие, из которого взяты эти наличные, если человек указал его сам */
  wallet?: string;
  /** Вид деятельности компании из реестра: номер строки в lib/oked.ts */
  firm?: number;
  /** Категория примерная: выбрана по виду деятельности, человек её ещё не подтвердил */
  soft?: boolean;
  /** Сумма из банка, если часть операции отделили в другую категорию. В amount тогда остаток */
  full?: number;
  /** Это отделённая часть: id исходной операции */
  part?: string;
}

export interface Limits { total: number; cats: Record<string, number> }
export interface StatementInfo { id: string; bank: 'kaspi' | 'halyk'; account: string; from: string; to: string; count: number; at: number; check: 'ok' | 'diff' | 'none'; /** Все карты и счета, если их в файле несколько */ cards?: string[] }
export interface Plan {
  id: string; title: string; amount: number; day: number; cat: string;
  /** Для рассрочки: сколько всего платежей и месяц первого из них */
  count?: number; start?: string;
}
export interface Party { id: string; title: string; date: string; amount: number }
export type Lang = 'ru' | 'kk';
export type Theme = 'auto' | 'light' | 'dark';
export type AlertKind = 'limits' | 'plans' | 'debts' | 'cash' | 'prices' | 'data';

/** Кем приходится получатель переводов */
export type Relative = 'husband' | 'wife' | 'child' | 'mother' | 'father' | 'sibling' | 'kin';

export interface Profile {
  name: string;
  phone: string;
  agreed: boolean;
  hideSums: boolean;
  limits: Limits;
  /** Запомненные категории: название операции → категория */
  rules: Record<string, string>;
  /** Близкие: имя, как в выписке, → кем приходится */
  family: Record<string, Relative>;
  statements: StatementInfo[];
  /** Операции из выписок, удалённые вручную: при повторной загрузке не возвращаем */
  removed: string[];
  plans: Plan[];
  /** Найденные регулярные платежи, которые человек попросил не показывать */
  notPlans: string[];
  parties: Party[];
  seen: string[];
  off: AlertKind[];
  rates: Record<string, number>;
  /** Нетипичные траты, про которые человек сказал «всё в порядке» */
  okay: string[];
  /** Когда в последний раз сохраняли резервную копию */
  backupAt: string;
  /** Какие разовые исправления старых данных уже сделаны */
  rev: number;
}
export const blankProfile = (name: string, phone: string): Profile => ({
  name, phone, agreed: false, hideSums: false, limits: { total: 0, cats: {} }, rules: {}, family: {}, statements: [], removed: [],
  plans: [], notPlans: [], parties: [], seen: [], off: [], rates: {}, okay: [], backupAt: '', rev: 2,
});

export interface Data { profile: Profile; ops: Op[] }
