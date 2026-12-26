import { blankProfile, type Data, type Op, type Profile } from './types.ts';

export const toBackup = (d: Data, at: string) => JSON.stringify({ app: 'tiyn', version: 1, at, ...d });

const str = (x: unknown): x is string => typeof x === 'string';
const plain = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
/** Файл мог прийти откуда угодно, поэтому берём из него только то, что похоже на наши данные */
export function fromBackup(text: string): Data | null {
  let j: unknown;
  try { j = JSON.parse(text); } catch { return null; }
  if (!plain(j) || j.app !== 'tiyn' || !Array.isArray(j.ops) || !plain(j.profile) || !str(j.profile.name)) return null;
  const ops = j.ops.filter((o): o is Op => plain(o) && str(o.id) && str(o.title) && str(o.cat) && (o.kind === 'out' || o.kind === 'in') && ['cash', 'kaspi', 'halyk'].includes(o.source as string)
    && typeof o.amount === 'number' && Number.isFinite(o.amount) && o.amount > 0 && str(o.date) && /^\d{4}-\d\d-\d\d$/.test(o.date) && (o.items === undefined || (Array.isArray(o.items) && o.items.every(i => plain(i) && str(i.name) && typeof i.sum === 'number'))) && (o.url === undefined || (str(o.url) && /^https?:\/\//.test(o.url))))
    .map(({ full, part, ...o }) => ({ ...o, note: str(o.note) ? o.note : '', excluded: !!o.excluded, createdAt: Number(o.createdAt) || 0, ...(typeof full === 'number' && full > o.amount ? { full } : {}), ...(str(part) ? { part } : {}) }));
  const blank = blankProfile(j.profile.name.slice(0, 24), str(j.profile.phone) ? j.profile.phone.replace(/\D/g, '').slice(0, 10) : ''), p = j.profile, profile = { ...blank } as Profile & Record<string, unknown>;
  // Поле берём, только если его вид совпадает с ожидаемым
  for (const [k, v] of Object.entries(blank)) if (k !== 'name' && k !== 'phone' && k in p && Array.isArray(p[k]) === Array.isArray(v) && typeof p[k] === typeof v && p[k] !== null) (profile as Record<string, unknown>)[k] = p[k];
  if (typeof p.rev !== 'number') profile.rev = 0;
  if (!plain(profile.limits.cats)) profile.limits = blank.limits;
  return { ops, profile };
}
