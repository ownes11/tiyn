import type { Data, Op, Profile } from './types.ts';

/**
 * Хранилище приложения. Сейчас данные лежат в браузере (LocalRepo).
 * Когда появится база Supabase, добавится второй класс с теми же методами, экраны менять не придётся.
 */
export interface Repo {
  load(): Promise<Data | null>;
  saveProfile(p: Profile): Promise<void>;
  putOps(ops: Op[]): Promise<void>;
  deleteOps(ids: string[]): Promise<void>;
  clear(): Promise<void>;
}

const SESSION = 'tiyn:session';
const key = (phone: string) => 'tiyn:v1:' + phone;

export const session = {
  get(): string | null { try { return localStorage.getItem(SESSION); } catch { return null; } },
  set(phone: string | null) {
    try { phone ? localStorage.setItem(SESSION, phone) : localStorage.removeItem(SESSION); } catch { /* память недоступна */ }
  },
};

export class LocalRepo implements Repo {
  private phone: string;
  constructor(phone: string) { this.phone = phone; }
  private read(): Data | null {
    const raw = localStorage.getItem(key(this.phone));
    return raw ? (JSON.parse(raw) as Data) : null;
  }
  private write(d: Data) { localStorage.setItem(key(this.phone), JSON.stringify(d)); }
  async load() { return this.read(); }
  async saveProfile(profile: Profile) { this.write({ ops: this.read()?.ops ?? [], profile }); }
  async putOps(ops: Op[]) {
    const d = this.read();
    if (!d) throw new Error('Профиль не найден');
    const m = new Map(d.ops.map(o => [o.id, o]));
    for (const o of ops) m.set(o.id, o);
    this.write({ ...d, ops: [...m.values()] });
  }
  async deleteOps(ids: string[]) {
    const d = this.read();
    if (!d) return;
    const gone = new Set(ids);
    this.write({ ...d, ops: d.ops.filter(o => !gone.has(o.id)) });
  }
  async clear() { localStorage.removeItem(key(this.phone)); }
}
