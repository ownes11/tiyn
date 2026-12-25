import { parseStatement, StatementError, toItems, toLines, type Line, type Statement } from './statement';

/** Читает PDF прямо в браузере: файл никуда не отправляется */
export async function readStatement(file: Blob, password?: string): Promise<Statement> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!new TextDecoder('latin1').decode(bytes.subarray(0, 1024)).includes('%PDF-')) throw new StatementError('broken');
  // Обработчик подключаем напрямую: отдельный файл-воркер не нужен, и чтение работает без интернета
  const g = globalThis as { pdfjsWorker?: unknown };
  const pdf = await (async () => {
    g.pdfjsWorker ??= await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
    return import('pdfjs-dist/legacy/build/pdf.mjs');
  })().catch(() => { throw new StatementError('load'); });
  const task = pdf.getDocument({ data: bytes, password, useSystemFonts: true, disableFontFace: true, verbosity: 0 });
  try {
    const doc = await task.promise, lines: Line[] = [];
    for (let i = 1; i <= Math.min(doc.numPages, 400); i++) {
      const page = await doc.getPage(i), text = await page.getTextContent();
      lines.push(...toLines(toItems(text.items as Parameters<typeof toItems>[0], page.getViewport({ scale: 1 }).transform), i));
      page.cleanup();
    }
    return parseStatement(lines);
  } catch (e) {
    if (e instanceof StatementError) throw e;
    const name = (e as Error)?.name;
    throw new StatementError(name === 'PasswordException' ? 'password' : 'broken');
  } finally { task.destroy().catch(() => {}); }
}
