export type Kind = 'out' | 'in';
export type Source = 'cash' | 'kaspi' | 'halyk';

export interface Op {
  id: string;
  kind: Kind;
  title: string;
  /** Целые тенге, всегда больше нуля. Направление задаёт kind. */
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
}

export interface Limits {
  total: number;
  cats: Record<string, number>;
}

export interface Profile {
  name: string;
  phone: string;
  agreed: boolean;
  hideSums: boolean;
  limits: Limits;
  /** Запомненные категории: название операции → категория */
  rules: Record<string, string>;
}

export interface Data {
  profile: Profile;
  ops: Op[];
}
