import { vendor } from './platform';
import { evenLight, textAngle } from './deskew';

type Canvas = { c: HTMLCanvasElement; g: CanvasRenderingContext2D };
/** Уменьшаем фото: распознаванию хватает 2000 пикселей, а память телефона не бесконечна */
async function toCanvas(file: Blob, max: number, angle = 0): Promise<Canvas> {
  const img = await createImageBitmap(file), k = Math.min(1, max / Math.max(img.width, img.height)), w = img.width * k, h = img.height * k;
  const a = (-angle * Math.PI) / 180, s = Math.abs(Math.sin(a)), q = Math.abs(Math.cos(a));
  const c = document.createElement('canvas');
  c.width = Math.round(w * q + h * s); c.height = Math.round(w * s + h * q);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.translate(c.width / 2, c.height / 2); g.rotate(a); g.drawImage(img, -w / 2, -h / 2, w, h);
  g.setTransform(1, 0, 0, 1, 0, 0);
  img.close();
  return { c, g };
}
function gray({ c, g }: Canvas) {
  const d = g.getImageData(0, 0, c.width, c.height).data, px = new Uint8Array(c.width * c.height);
  for (let i = 0; i < px.length; i++) px[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
  return { px, w: c.width, h: c.height };
}
const angleOf = async (file: Blob) => textAngle(gray(await toCanvas(file, 700)));
/** Снимок для распознавания: ровный, серый и с одинаковым светом по всему листу */
async function clean(file: Blob, angle: number) {
  const x = await toCanvas(file, 2000, angle), px = evenLight(gray(x)), img = x.g.createImageData(x.c.width, x.c.height);
  for (let i = 0; i < px.length; i++) { img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = px[i]; img.data[i * 4 + 3] = 255; }
  x.g.putImageData(img, 0, 0);
  return x.c;
}

let qr: Promise<typeof import('zxing-wasm/reader')> | null = null;
const loadQr = () => (qr ??= (async () => {
  const [z, wasmBinary] = await Promise.all([import('zxing-wasm/reader'), vendor('zxing_reader.wasm')]);
  await z.prepareZXingModule({ overrides: { wasmBinary }, fireImmediately: true });
  return z;
})().catch(e => { qr = null; throw e; }));

/** Ищет QR-код на фотографии: его текст и угол, под которым снят чек */
export async function readQr(file: Blob): Promise<{ text: string; angle: number }[]> {
  const z = await loadQr();
  for (const max of [2400, 1200]) {
    const { c, g } = await toCanvas(file, max);
    const found = await z.readBarcodes(g.getImageData(0, 0, c.width, c.height), { formats: ['QRCode'], tryHarder: true, maxNumberOfSymbols: 4 });
    const good = found.filter(f => f.isValid && f.text).map(f => { const { topLeft: a, topRight: b } = f.position; return { text: f.text, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI }; });
    if (good.length) return good;
  }
  return [];
}

type Worker = Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>>;
let reader: Promise<{ w: Worker; on: (f: (part: number) => void) => void; broken: Promise<never> }> | null = null;
/** Программа распознавания и модель, около 3,5 МБ. Загружаем один раз и держим наготове для следующих чеков. */
const loadReader = () => (reader ??= (async () => {
  const [{ createWorker }, core, worker, rus] = await Promise.all([import('tesseract.js'), vendor('tesseract-core.js'), vendor('tesseract-worker.js'), vendor('rus.txt')]);
  // Ядро, языковую модель и воркер склеиваем в один файл: тогда воркеру не нужно ничего догружать самому
  const model = new TextDecoder().decode(rus);
  const give = `const RUS=Uint8Array.from(atob("${model}"),c=>c.charCodeAt(0)),net=self.fetch.bind(self);self.fetch=(u,o)=>/rus\\.traineddata/.test(u)?Promise.resolve(new Response(RUS)):net(u,o);\n`;
  const path = URL.createObjectURL(new Blob([give, core, '\n;', worker], { type: 'text/javascript' }));
  let fail: (e: unknown) => void = () => {}, step: (part: number) => void = () => {};
  const broken = new Promise<never>((_, no) => { fail = no; });
  broken.catch(() => { reader = null; });
  const making = createWorker('rus', 1, { workerPath: path, workerBlobURL: false, cacheMethod: 'none', langPath: 'https://local', errorHandler: e => fail(e), logger: m => { if (m.status === 'recognizing text') step(m.progress); } });
  making.catch(() => {});
  const w = await Promise.race([making, broken, new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), 90_000))]);
  URL.revokeObjectURL(path);
  await w.setParameters({ tessedit_pageseg_mode: '6' as never, preserve_interword_spaces: '1' });
  return { w, on: (f: typeof step) => { step = f; }, broken };
})().catch(e => { reader = null; throw e; }));

/** Заранее загружает распознавание, пока человек достаёт чек */
export const warmUp = () => { loadQr().then(() => loadReader()).catch(() => { /* загрузим, когда понадобится */ }); };

const WORDS = /(итог|всего|сумма|чек|кассир|касса|бин|ндс|тоо|карта|наличн|жиын|барлығы|\d\d\.\d\d\.\d{2,4})/gi;
/** Распознаёт текст чека на устройстве. Сначала выравнивает снимок: чек могли снять под наклоном, боком или вверх ногами. */
export async function readPhoto(file: Blob, onStep: (part: number) => void, qrAngle?: number): Promise<string> {
  onStep(0.02);
  const [r, angle] = await Promise.all([loadReader(), qrAngle ?? angleOf(file)]);
  let done = 0, timer: ReturnType<typeof setTimeout> | undefined;
  r.on(p => onStep(0.35 + Math.min(0.63, (done + p) * 0.31)));
  const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error('timeout')), 90_000); });
  const read = async (a: number) => {
    const { text, confidence } = (await Promise.race([r.w.recognize(await clean(file, a)), r.broken, late])).data;
    done++;
    return { text, good: confidence + Math.min(6, new Set(text.toLowerCase().match(WORDS)).size) * 12 };
  };
  try {
    const first = await read(angle);
    // Вверх ногами получается бессмыслица: ни одного знакомого слова
    if (qrAngle !== undefined || first.good >= 85) return first.text;
    const flip = await read(angle + 180);
    return flip.good > first.good ? flip.text : first.text;
  } catch (e) { r.w.terminate(); reader = null; throw e; } finally { clearTimeout(timer); }
}
