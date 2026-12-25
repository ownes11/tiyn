import type { Op } from './types.ts';
import { cat, SOURCES } from './categories.ts';
import { show } from './report.ts';
import { t } from './i18n.ts';

/** Таблица для Excel. Кавычки удваиваем, а ячейки, похожие на формулы, обезвреживаем. */
export function toCsv(ops: Op[]): string {
  const cell = (v: string | number) => { const s = String(v); return '"' + (typeof v === 'string' && /^[=+\-@\t]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'; };
  const head = ['Дата', 'Вид', 'Название', 'Категория', 'Источник', 'Сумма', 'Учитывается', 'Комментарий'].map(x => t(x));
  const rows = [...ops].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt).map(o => [o.date, o.kind === 'in' ? t('доход') : t('расход'), show(o.title), t(cat(o.cat).name), t(SOURCES[o.source]), String(o.amount).replace('.', ','), o.own || o.excluded ? t('нет') : t('да'), o.note]);
  return '\ufeff' + [head, ...rows].map(r => r.map(cell).join(';')).join('\r\n');
}
