// Кладёт файлы распознавания рядом с сайтом, чтобы ничего не загружать со сторонних серверов
import { copyFileSync, mkdirSync } from 'node:fs';
export const VENDOR = {
  'zxing_reader.wasm': 'zxing-wasm/dist/reader/zxing_reader.wasm',
  'tesseract-core.js': 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'tesseract-worker.js': 'tesseract.js/dist/worker.min.js',
  'rus.traineddata.bin': '@tesseract.js-data/rus/4.0.0_best_int/rus.traineddata.gz',
};
const to = process.argv[2] ?? 'public/vendor';
mkdirSync(to, { recursive: true });
for (const [name, from] of Object.entries(VENDOR)) copyFileSync('node_modules/' + from, `${to}/${name}`);
