/** Всё, что зависит от того, где открыто приложение: на своём сайте или одной страницей для показа */
const PREVIEW = !!process.env.NEXT_PUBLIC_PREVIEW;
export const isPreview = PREVIEW;
/** Папка, в которой лежит сайт: на GitHub Pages это имя репозитория, на своём домене пусто */
export const BASE = process.env.NEXT_PUBLIC_BASE ?? '';
type Downloads = { save(f: { filename: string; data: string | Blob }): Promise<unknown> };
type Host = { use(name: string): Promise<unknown>; };
const host = () => (globalThis as { claude?: Host }).claude;

/** Тяжёлые файлы распознавания лежат рядом с сайтом и загружаются, только когда понадобятся */
export async function vendor(name: string): Promise<ArrayBuffer> {
  const r = await fetch((PREVIEW ? '' : BASE + '/') + 'vendor/' + name);
  if (!r.ok) throw new Error('vendor ' + r.status);
  return r.arrayBuffer();
}

let downloads: Promise<Downloads | null> | null = null;
export const canSave = async () => !PREVIEW || !!(await (downloads ??= (host()?.use('downloads') as Promise<Downloads | null> | undefined) ?? Promise.resolve(null)));
export async function saveFile(name: string, text: string | Blob, type: string): Promise<boolean> {
  if (PREVIEW) {
    const d = (await canSave()) && (await downloads);
    if (!d) return false;
    try { await d.save({ filename: name, data: text }); return true; } catch { return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return true;
}

/** Вопрос к Claude от имени того, кто открыл страницу. Есть только внутри Claude: на своём сайте для этого нужен сервер с ключом. */
export type Ask = (input: { role: 'user' | 'assistant'; content: string }[], o: { cache: false; signal: AbortSignal; onText(x: { text: string }): void }) => Promise<{ text: string; truncated: boolean }>;
let asker: Promise<Ask | null> | null = null;
export const claude = () => (asker ??= ((host()?.use('sample') as Promise<Ask | null> | undefined) ?? Promise.resolve(null)).catch(() => null));

/** Распознавание речи делает сам браузер. В Firefox и внутри некоторых приложений его нет. */
export interface Recognizer { lang: string; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null; start(): void; stop(): void }
export function speech(): (new () => Recognizer) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, new () => Recognizer>;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}
