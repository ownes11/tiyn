import { blankProfile, type Data, type Lang, type Op, type Profile, type Theme } from './types.ts';
import { guess, ruleFor } from './categories.ts';
import { tidy } from './merchants.ts';
import { isSealed, makeKey, open, pause, seal, type Key, type Sealed } from './lock.ts';

/**
 * Хранилище приложения. Сейчас данные лежат в браузере (LocalRepo).
 * Когда появится база Supabase, добавится второй класс с теми же методами, экраны менять не придётся.
 */
export interface Repo {
  load(): Promise<Data | null>;
  save(d: Data): Promise<void>;
  saveProfile(p: Profile): Promise<void>;
  putOps(ops: Op[]): Promise<void>;
  deleteOps(ids: string[]): Promise<void>;
  clear(): Promise<void>;
}

const SESSION = 'tiyn:session', LANG = 'tiyn:lang', THEME = 'tiyn:theme';
const key = (phone: string) => 'tiyn:v1:' + phone;

export const session = {
  get(): string | null { try { return localStorage.getItem(SESSION); } catch { return null; } },
  set(phone: string | null) {
    try { phone ? localStorage.setItem(SESSION, phone) : localStorage.removeItem(SESSION); } catch { /* память недоступна */ }
  },
};

export const savedLang = {
  get(): Lang { try { return localStorage.getItem(LANG) === 'kk' ? 'kk' : 'ru'; } catch { return 'ru'; } },
  set(l: Lang) { try { localStorage.setItem(LANG, l); } catch { /* память недоступна */ } },
};

export const savedTheme = {
  get(): Theme { try { const t = localStorage.getItem(THEME); return t === 'light' || t === 'dark' ? t : 'auto'; } catch { return 'auto'; } },
  set(t: Theme) { try { localStorage.setItem(THEME, t); } catch { /* память недоступна */ } },
};

/** Данные, сохранённые прошлой версией, дополняем новыми полями */
export function upgrade(d: Data): Data {
  const c = (x: string) => (x === 'clothes' ? 'shop' : x), keys = (r: Record<string, number>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [c(k), v]));
  const p = { ...blankProfile(d.profile.name, d.profile.phone), ...d.profile }, rev = d.profile.rev ?? 0;
  // Раньше из «ТОО "JSI.KZ"» пропадало «KZ». Возвращаем название целиком, а запомненный ответ переносим на него
  const rules = Object.fromEntries(Object.entries(p.rules).map(([k, v]) => [k, c(v)])), ops = d.ops.map(o => {
    const raw = o.stmt && o.raw?.includes('KZ') ? o.raw.replace(/^(Покупка|Purchase|Возврат( покупки)?|Refund)[:\s]+/i, '') : '', title = raw && tidy(raw);
    const x = o.cat === 'clothes' ? { ...o, cat: 'shop' } : o;
    if (!title || title === o.title || o.title !== tidy(raw, true)) return x;
    const now = { ...x, title };
    if (Object.hasOwn(rules, ruleFor(o))) rules[ruleFor(now)] = rules[ruleFor(o)];
    return now;
  });
  // Рестораны раньше лежали в кафе, а садака в подарках. Переносим один раз и не трогаем места, для которых человек сам выбрал категорию
  const moved = [['cafe', 'rest'], ['gift', 'charity']].slice(rev);
  const split = !moved.length ? ops : ops.map(o => {
    const to = o.stmt && !Object.hasOwn(rules, ruleFor(o)) ? moved.find(([from]) => from === o.cat)?.[1] : undefined;
    return to && guess(o.raw ?? o.title).cat === to ? { ...o, cat: to } : o;
  });
  return { ops: split, profile: { ...p, rev: 2, limits: { ...p.limits, cats: keys(p.limits.cats) }, rules } };
}

/** Профили на этом устройстве. Имя лежит отдельно от данных, чтобы показать его до ввода кода. */
const PROFILES = 'tiyn:profiles';
export interface Known { phone: string; name: string; locked: boolean }
export const known = {
  list(): Known[] {
    try {
      const names = JSON.parse(localStorage.getItem(PROFILES) ?? '{}') as Record<string, string>, res: Known[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if (!k.startsWith(key(''))) continue;
        const phone = k.slice(key('').length), j = JSON.parse(localStorage.getItem(k)!) as Data | Sealed;
        res.push({ phone, name: names[phone] ?? (isSealed(j) ? '' : j.profile.name), locked: isSealed(j) });
      }
      return res;
    } catch { return []; }
  },
  name(phone: string, name: string | null) {
    try { const j = JSON.parse(localStorage.getItem(PROFILES) ?? '{}'); if (name) j[phone] = name; else delete j[phone]; localStorage.setItem(PROFILES, JSON.stringify(j)); } catch { /* имя покажем позже */ }
  },
};
const TRIES = 'tiyn:tries:';
export const tries = {
  get(phone: string): { n: number; until: number } { try { return JSON.parse(localStorage.getItem(TRIES + phone) ?? '') as { n: number; until: number }; } catch { return { n: 0, until: 0 }; } },
  fail(phone: string) { const n = tries.get(phone).n + 1, r = { n, until: Date.now() + pause(n) * 1000 }; try { localStorage.setItem(TRIES + phone, JSON.stringify(r)); } catch { /* не критично */ } return r; },
  clear(phone: string) { try { localStorage.removeItem(TRIES + phone); } catch { /* не критично */ } },
};

export class LockedError extends Error {}
export class LocalRepo implements Repo {
  private phone: string;
  private key: Key | null = null;
  /** Записи идут строго по очереди: шифрование занимает время, и более старая запись не должна лечь поверх новой */
  private queue: Promise<unknown> = Promise.resolve();
  constructor(phone: string) { this.phone = phone; }
  private raw(): Data | Sealed | null { const s = localStorage.getItem(key(this.phone)); return s ? JSON.parse(s) : null; }
  private async read(): Promise<Data | null> {
    const x = this.raw();
    if (!isSealed(x)) return x;
    if (!this.key || this.key.salt !== x.salt) throw new LockedError('locked');
    return JSON.parse(await open(x, this.key)) as Data;
  }
  private async write(d: Data) { const s = JSON.stringify(d); localStorage.setItem(key(this.phone), this.key ? JSON.stringify(await seal(s, this.key)) : s); }
  private next<T>(f: () => Promise<T>): Promise<T> { const r = this.queue.then(f, f); this.queue = r.catch(() => {}); return r; }

  get locked() { return isSealed(this.raw()); }
  /** Верный ли код. Если да, данные можно читать. */
  async unlock(pin: string): Promise<boolean> {
    const x = this.raw();
    if (!isSealed(x)) return true;
    const k = await makeKey(pin, x.salt);
    try { await open(x, k); } catch { return false; }
    this.key = k;
    return true;
  }
  /** Ставит, меняет или снимает код (null) */
  setPin(pin: string | null) { return this.next(async () => { const d = await this.read(); this.key = pin ? await makeKey(pin) : null; if (d) await this.write(d); }); }

  load() { return this.next(async () => { const d = await this.read(); return d && upgrade(d); }); }
  save(d: Data) { return this.next(() => this.write(d)); }
  saveProfile(profile: Profile) { return this.next(async () => this.write({ ops: (await this.read())?.ops ?? [], profile })); }
  putOps(ops: Op[]) {
    return this.next(async () => {
      const d = await this.read();
      if (!d) throw new Error('Профиль не найден');
      const m = new Map(d.ops.map(o => [o.id, o]));
      for (const o of ops) m.set(o.id, o);
      await this.write({ ...d, ops: [...m.values()] });
    });
  }
  deleteOps(ids: string[]) {
    return this.next(async () => {
      const d = await this.read();
      if (!d) return;
      const gone = new Set(ids);
      await this.write({ ...d, ops: d.ops.filter(o => !gone.has(o.id)) });
    });
  }
  clear() { return this.next(async () => { localStorage.removeItem(key(this.phone)); known.name(this.phone, null); tries.clear(this.phone); }); }
}
