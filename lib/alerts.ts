import type { AlertKind, Op, Profile } from './types.ts';
import { cat } from './categories.ts';
import { addDays, dayMonth, daysBetween, monthOf } from './dates.ts';
import { byKey, cashLeft, counted, inMonth, sum } from './stats.ts';
import { regular } from './plans.ts';
import { balances } from './debts.ts';
import { tenge } from './format.ts';
import { t } from './i18n.ts';

export interface Alert { id: string; kind: AlertKind; title: string; text: string; to: string; icon: string; tone: 'b' | 'g' | 'y' | 'r' }
export const ALERT_KINDS: [AlertKind, string, string][] = [
  ['limits', 'Лимиты', 'При 80% и 100% лимита'],
  ['plans', 'Регулярные платежи', 'За три дня до списания'],
  ['prices', 'Рост цен', 'Когда регулярный платёж подорожал'],
  ['debts', 'Қарыз и той', 'Долг старше двух недель и той в ближайшие 14 дней'],
  ['cash', 'Наличные', 'Если снятые деньги не разобраны неделю'],
  ['data', 'Выписки', 'Когда пора загрузить новую'],
];

/** Уведомления считаются из данных при каждом открытии, поэтому не могут устареть */
export function alerts(ops: Op[], profile: Profile, now: string): Alert[] {
  const r: Alert[] = [], m = monthOf(now), month = inMonth(counted(ops), m);
  const limit = (id: string, name: string, l: number, v: number) => {
    if (!l || v < l * 0.8) return;
    const over = v > l;
    r.push({ id: `limit:${m}:${id}:${over ? 100 : 80}`, kind: 'limits', icon: 'warn', tone: over ? 'r' : 'y', to: 'limits',
      title: over ? t('Лимит превышен: {0}', name) : t('Лимит почти исчерпан: {0}', name), text: t('{0} из {1}', tenge(v), tenge(l)) });
  };
  limit('total', t('весь месяц'), profile.limits.total, sum(month));
  const by = byKey(month, o => o.cat) as Record<string, number>;
  for (const [c, l] of Object.entries(profile.limits.cats)) limit(c, t(cat(c).name).toLowerCase(), l, by[c] ?? 0);

  for (const p of regular(ops, profile, now)) {
    const d = daysBetween(now, p.next);
    if (d >= 0 && d <= 3) r.push({ id: `plan:${p.id}:${p.next}`, kind: 'plans', icon: 'cal', tone: 'b', to: 'plans', title: `${dayMonth(p.next)}: ${p.title}`, text: t('Ожидается списание {0}', tenge(p.amount)) });
    if (p.was && p.amount > p.was) r.push({ id: `price:${p.id}:${p.amount}`, kind: 'prices', icon: 'up', tone: 'r', to: 'plans', title: t('{0}: дороже на {1}%', p.title, Math.round((p.amount / p.was - 1) * 100)), text: t('Было {0}, стало {1}', tenge(p.was), tenge(p.amount)) });
  }
  for (const b of balances(ops)) {
    const d = daysBetween(b.since, now);
    if (Math.abs(b.sum) >= 1 && d >= 14) r.push({ id: `debt:${b.key}:${b.since}:${Math.floor(d / 14)}`, kind: 'debts', icon: 'user', tone: b.sum > 0 ? 'g' : 'y', to: 'toi-debt',
      title: b.sum > 0 ? t('{0} должен вам {1}', b.name, tenge(b.sum)) : t('Вы должны {1}: {0}', b.name, tenge(-b.sum)), text: t('Прошло дней: {0}', d) });
  }
  for (const p of profile.parties) {
    const d = daysBetween(now, p.date);
    if (d >= 0 && d <= 14) r.push({ id: `toi:${p.id}`, kind: 'debts', icon: 'cal', tone: 'y', to: 'toi', title: `${dayMonth(p.date)}: ${p.title}`, text: p.amount ? t('Вы хотели подарить {0}', tenge(p.amount)) : t('Подумайте о подарке заранее') });
  }
  const wallets = cashLeft(ops);
  for (const o of ops) {
    const w = wallets.get(o.id);
    if (w && w.left > o.amount * 0.1 && daysBetween(o.date, now) >= 7 && daysBetween(o.date, now) <= 45) r.push({ id: `cash:${o.id}`, kind: 'cash', icon: 'cash', tone: 'y', to: 'cash-' + o.id, title: t('Наличные не разобраны'), text: t('Снятие {0}: осталось распределить {1}', dayMonth(o.date), tenge(w.left)) });
  }
  for (const bank of ['kaspi', 'halyk'] as const) {
    const last = profile.statements.filter(s => s.bank === bank).reduce((a, s) => (s.to > a ? s.to : a), '');
    if (last && last < addDays(now, -14)) r.push({ id: `data:${bank}:${last}`, kind: 'data', icon: 'file', tone: 'b', to: 'upload', title: t('Пора загрузить выписку {0}', bank === 'kaspi' ? 'Kaspi' : 'Halyk'), text: t('Последняя операция в загруженных: до {0}', dayMonth(last)) });
  }
  // Данные живут только в браузере, поэтому раз в месяц напоминаем про копию
  if (profile.statements.length && (!profile.backupAt || daysBetween(profile.backupAt, now) >= 30)) r.push({ id: `backup:${profile.backupAt || 'none'}`, kind: 'data', icon: 'download', tone: 'b', to: 'profile', title: t('Сохраните резервную копию'),
    text: profile.backupAt ? t('Последняя была {0}', dayMonth(profile.backupAt)) : t('Операции хранятся только в этом браузере') });
  return r.filter(a => !profile.off.includes(a.kind));
}
