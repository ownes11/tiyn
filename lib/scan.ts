import { vendor } from './platform';

/** Уменьшаем фото: распознаванию хватает 2000 пикселей, а память телефона не бесконечна */
async function toCanvas(file: Blob, max: number) {
  const img = await createImageBitmap(file), k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return { c, g };
}

let qr: Promise<typeof import('zxing-wasm/reader')> | null = null;
const loadQr = () => (qr ??= (async () => {
  const [z, wasmBinary] = await Promise.all([import('zxing-wasm/reader'), vendor('zxing_reader.wasm')]);
  await z.prepareZXingModule({ overrides: { wasmBinary }, fireImmediately: true });
  return z;
})().catch(e => { qr = null; throw e; }));

/** Ищет QR-код на фотографии и возвращает его текст */
export async function readQr(file: Blob): Promise<string[]> {
  const z = await loadQr();
  for (const max of [2400, 1200]) {
    const { c, g } = await toCanvas(file, max);
    const found = await z.readBarcodes(g.getImageData(0, 0, c.width, c.height), { formats: ['QRCode'], tryHarder: true, maxNumberOfSymbols: 4 });
    const texts = found.filter(f => f.isValid && f.text).map(f => f.text);
    if (texts.length) return texts;
  }
  return [];
}

/** Распознаёт текст чека на устройстве. Модель около 6 МБ, загружается один раз. */
export async function readPhoto(file: Blob, onStep: (part: number) => void): Promise<string> {
  onStep(0.02);
  const [{ createWorker }, core, worker, rus, { c }] = await Promise.all([import('tesseract.js'), vendor('tesseract-core.js'), vendor('tesseract-worker.js'), vendor('rus.traineddata.bin'), toCanvas(file, 2000)]);
  onStep(0.3);
  // Ядро, языковую модель и воркер склеиваем в один файл: тогда воркеру не нужно ничего догружать самому
  const model = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(new Blob([rus])); });
  const give = `const RUS=Uint8Array.from(atob("${model}"),c=>c.charCodeAt(0)),net=self.fetch.bind(self);self.fetch=(u,o)=>/rus\\.traineddata/.test(u)?Promise.resolve(new Response(RUS)):net(u,o);\n`;
  const path = URL.createObjectURL(new Blob([give, core, '\n;', worker], { type: 'text/javascript' }));
  let fail: (e: unknown) => void = () => {};
  // Если воркер упал или завис, экран не должен ждать вечно
  const broken = new Promise<never>((_, no) => { fail = no; }), timer = setTimeout(() => fail(new Error('timeout')), 90_000);
  let w: Awaited<ReturnType<typeof createWorker>> | undefined;
  try {
    const making = createWorker('rus', 1, { workerPath: path, workerBlobURL: false, cacheMethod: 'none', langPath: 'https://local', errorHandler: e => fail(e),
      logger: m => { if (m.status === 'recognizing text') onStep(0.4 + m.progress * 0.6); } });
    making.catch(() => {});
    w = await Promise.race([making, broken]);
    await w.setParameters({ tessedit_pageseg_mode: '6' as never, preserve_interword_spaces: '1' });
    return (await Promise.race([w.recognize(c), broken])).data.text;
  } finally { clearTimeout(timer); URL.revokeObjectURL(path); w?.terminate(); }
}
