import { readFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { parseStatement, toItems, toLines, type Line, type Row, type Statement } from '../lib/bank/statement.ts';
import { blankProfile, type Op, type Profile } from '../lib/types.ts';

/** Читает образец выписки так же, как браузер. Все образцы выдуманы. */
export async function sample(name: string): Promise<Statement> {
  const task = getDocument({ data: new Uint8Array(readFileSync(`tests/samples/obrazec-${name}.pdf`)), verbosity: 0 }), doc = await task.promise, lines: Line[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i), text = await page.getTextContent();
    lines.push(...toLines(toItems(text.items as Parameters<typeof toItems>[0], page.getViewport({ scale: 1 }).transform), i));
  }
  await task.destroy();
  return parseStatement(lines);
}
export const op = (date: string, amount: number, x: Partial<Op> = {}): Op =>
  ({ id: date + amount + (x.title ?? ''), kind: 'out', title: 'X', amount, cat: 'food', source: 'cash', date, note: '', excluded: false, createdAt: 0, ...x });
export const profile = (x: Partial<Profile> = {}): Profile => ({ ...blankProfile('Тест', '7000000000'), ...x });
export const st = (bank: 'kaspi' | 'halyk', rows: Partial<Row>[], x: Partial<Statement> = {}): Statement =>
  ({ bank, account: bank === 'kaspi' ? '1111' : '2222', from: '2026-11-01', to: '2026-11-30', check: 'none', diff: 0, unread: 0, owner: 'тест т.', rows: rows.map(r => ({ date: '2026-11-10', amount: -1000, cur: 'KZT', type: 'purchase', details: 'Магазин', ...r })), ...x });
