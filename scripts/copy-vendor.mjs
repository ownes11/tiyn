// Кладёт файлы распознавания рядом с сайтом, чтобы ничего не загружать со сторонних серверов
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const FILES = {
  'zxing_reader.wasm': 'zxing-wasm/dist/reader/zxing_reader.wasm',
  'tesseract-core.js': 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'tesseract-worker.js': 'tesseract.js/dist/worker.min.js',
};
const to = process.argv[2] ?? 'public/vendor';
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
for (const [name, from] of Object.entries(FILES)) copyFileSync('node_modules/' + from, `${to}/${name}`);
// Языковую модель храним текстом: не всякий хостинг отдаёт странице файлы неизвестного типа
// Реестр компаний собирает scripts/build-firms.mjs
if (existsSync('data/firms.txt')) copyFileSync('data/firms.txt', `${to}/firms.txt`);
writeFileSync(`${to}/rus.txt`, readFileSync('node_modules/@tesseract.js-data/rus/4.0.0_best_int/rus.traineddata.gz').toString('base64'));
