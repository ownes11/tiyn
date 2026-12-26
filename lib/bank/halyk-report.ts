import type { Line, OpType, Row, Statement } from './statement.ts';
import { StatementError } from './statement.ts';

/**
 * «Аналитический отчет по операциям клиента» из приложения Halyk. Это не выписка по одной карте, а таблица сразу
 * по всем счетам: с категориями банка, но без остатков. Текст внутри ячеек переносится, поэтому столбцы ищем по координатам.
 */
export const isHalykReport = (head: string) => /Аналитический отч[её]т по операциям/i.test(head);

const HEADS = [/^Дата$/, /^Тип$/, /^Продукт$/, /^Сч[её]т$/, /^Категория$/, /^(Код|MCC|МСС)/, /^Название/, /^Сумма$/, /^Описание$/];
const [DATE, KIND, PRODUCT, ACCOUNT, CATEGORY, MCC, TITLE, SUM, ABOUT] = HEADS.keys();
/** Ячейка в три строки занимает по 6 пунктов вверх и вниз от середины */
const REACH = 16;

const CATS: [RegExp, string][] = [
  [/супермаркет|продукт/i, 'food'], [/кафе|ресторан/i, 'cafe'], [/транспорт|такси|авто|азс/i, 'transport'], [/одежд|обувь|электроник|техник|маркетплейс|покупки/i, 'shop'],
  [/здоровье|медицин|аптек/i, 'health'], [/спорт|красот/i, 'beauty'], [/развлеч/i, 'fun'], [/путешеств/i, 'travel'], [/образован/i, 'study'], [/коммунал|для дома|^дом/i, 'home'], [/благотвор/i, 'charity'], [/подар|цветы/i, 'gift'],
  [/налог|штраф|госуслуг/i, 'gov'],
];
const bankCat = (name: string, mcc: string) => (/^(4812|4814)$/.test(mcc) ? 'phone' : CATS.find(([re]) => re.test(name))?.[1]);

function typeOf(category: string, title: string, out: boolean): OpType {
  if (/между своими/i.test(category)) return 'own';
  if (/возврат|отмена/i.test(title)) return 'refund';
  if (/снятие наличных/i.test(category)) return 'withdraw';
  if (/финансовые услуги/i.test(category) && /обслуживан|комисси/i.test(title)) return 'fee';
  if (/зарплат/i.test(category)) return 'salary';
  if (/перевод/i.test(category)) return out ? 'transfer' : 'topup';
  return out ? 'purchase' : 'topup';
}

const LATIN: Record<string, string> = { а: 'a', ә: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'i', к: 'k', қ: 'k', л: 'l', м: 'm', н: 'n', ң: 'n', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ұ: 'u', ү: 'u', ф: 'f', х: 'h', һ: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ы: 'i', і: 'i', э: 'e', ю: 'iu', я: 'ia', ъ: '', ь: '' };
/** Одно имя банк пишет то кириллицей, то латиницей: «Айгүл» и «Aigul» должны совпасть */
const plain = (s: string) => [...s.toLowerCase()].map(c => LATIN[c] ?? c).join('').replace(/y/g, 'i').replace(/kh/g, 'h').replace(/(.)\1+/g, '$1');
const proper = (w: string) => w[0].toUpperCase() + w.slice(1).toLowerCase();
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();
const amountOf = (s: string) => Number(s.replace(/[^\d,.]/g, '').replace(',', '.'));

export function halykReport(lines: Line[], text: string): Statement {
  const cells = lines.flatMap(l => (l.y === null ? [] : (l.cells ?? []).map(c => ({ ...c, y: l.y!, page: l.page, text: squash(c.text) }))));
  // Заголовок стоит по центру столбца, а текст прижат к левому краю: край берём там, где начинается больше всего ячеек
  const top = cells.find(c => HEADS[TITLE].test(c.text));
  if (!top) throw new StatementError('empty');
  const names = HEADS.map(re => cells.find(c => c.page === top.page && Math.abs(c.y - top.y) < 8 && re.test(c.text)));
  if (names.some(n => !n)) throw new StatementError('empty');
  const under = cells.filter(c => c.page > top.page || c.y < top.y - 8);
  const starts = names.map((n, i) => {
    const count = new Map<number, number>(), left = i ? names[i - 1]!.x + names[i - 1]!.w : 0;
    for (const c of under) if (c.x > left && c.x <= n!.x + n!.w) { const x = Math.round(c.x); count.set(x, (count.get(x) ?? 0) + 1); }
    return ([...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? n!.x) - 2;
  });
  const column = (x: number) => starts.findLastIndex(s => x >= s);

  const table = under.map(c => ({ ...c, col: column(c.x) }));
  const found = table.filter(c => c.col === KIND && /^(Расход|Доход)$/.test(c.text)).map(c => ({ page: c.page, y: c.y, cols: HEADS.map(() => [] as string[]) }));
  const byPage = Map.groupBy(found, f => f.page);
  for (const c of table) {
    let best: (typeof found)[number] | undefined;
    for (const f of byPage.get(c.page) ?? []) if (!best || Math.abs(f.y - c.y) < Math.abs(best.y - c.y)) best = f;
    if (best && c.col >= 0 && Math.abs(best.y - c.y) <= REACH) best.cols[c.col].push(c.text);
  }

  const p = text.match(/за период с (\d\d)\.(\d\d)\.(\d{4}) по (\d\d)\.(\d\d)\.(\d{4})/i);
  const fio = text.match(/операциям клиента\s+(?:Сумма расходов\s*[\d\s.,]+₸\s*)?([\p{L}-]+)\s+([\p{L}-]+)/u);
  const me = fio && !/^(Сумма|за)$/i.test(fio[1]) ? [plain(fio[2]), plain(fio[1])] : null;
  const cards = [...new Set(found.map(f => f.cols[ACCOUNT].join('').match(/\*(\d{4})$/)?.[1]).filter(x => !!x))] as string[];

  const rows: Row[] = [], used = new Map<string, number>(), seen = { out: 0, in: 0 };
  let unread = 0, summed = 0;
  for (const { cols } of found) {
    const at = (i: number) => squash(cols[i].join(' '));
    const date = cols[DATE].join('').replace(/\s/g, ''), amount = amountOf(at(SUM)), out = at(KIND) === 'Расход';
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !/\d.*₸$/.test(at(SUM)) || !Number.isFinite(amount)) { unread++; continue; }
    const category = at(CATEGORY), full = at(ABOUT).length > at(TITLE).length ? at(ABOUT) : at(TITLE), type = typeOf(category, full, out);
    // Переводы между своими счетами банк в итоги не включает
    if (type !== 'own') { seen[out ? 'out' : 'in'] += amount; summed++; }
    // Бонусы не деньги, а погашение на ноль ничего не меняет
    if (!amount || /бонус/i.test(category) || /бонус/i.test(at(PRODUCT))) continue;
    const card = at(ACCOUNT).match(/\*(\d{4})$/)?.[1] ?? '';
    used.set(card, (used.get(card) ?? 0) + 1);
    const row: Row = { date, amount: out ? -amount : amount, cur: 'KZT', type, details: full, account: card, bankCat: bankCat(category, at(MCC)) };
    const who = /перевод/i.test(category) ? full.match(/^[^:]+:\s*([\p{L}'-]+(?: [\p{L}'-]+)+)$/u)?.[1].split(' ') : undefined;
    const other = full.match(/на карту \*(\d{4})$/)?.[1];
    if (who) {
      row.details = `${proper(who[0])} ${who.at(-1)![0].toUpperCase()}.`;
      if (me && plain(who[0]) === me[0] && plain(who.at(-1)!) === me[1]) row.type = 'own';
    } else if (other && cards.includes(other)) row.type = 'own';
    // Полный номер чужого счёта не храним
    else row.details = full.replace(/KZ[\dA-Z]{14}(\d{4})/g, '*$1');
    rows.push(row);
  }
  if (!rows.length && !unread) throw new StatementError('empty');

  const total = (label: string) => { const m = text.match(new RegExp(`${label}\\s*(\\d[\\d ]*(?:,\\d+)?)\\s*₸`, 'i')); return m ? amountOf(m[1]) : undefined; };
  const spent = total('Сумма расходов'), came = total('Сумма доходов'), known = spent !== undefined && came !== undefined;
  const gaps = known ? [spent - seen.out, came - seen.in] : [0, 0];
  // В строках суммы округлены до тенге, а в итоге нет: на каждой строке может набежать до половины тенге
  const ok = Math.abs(gaps[0]) + Math.abs(gaps[1]) <= Math.max(1, summed / 2);
  const dates = rows.map(r => r.date).sort();
  return {
    bank: 'halyk', account: [...used].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '', cards, from: p ? `${p[3]}-${p[2]}-${p[1]}` : dates[0], to: p ? `${p[6]}-${p[5]}-${p[4]}` : dates.at(-1)!, rows,
    check: !known ? 'none' : ok ? 'ok' : 'diff', diff: Math.round(gaps.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a)) * 100) / 100, unread, owner: '',
    report: { out: spent ?? seen.out, in: came ?? seen.in },
  };
}
