// Собирает то же приложение в один HTML-файл, чтобы показывать его без сервера
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { THEME_SCRIPT } from '../lib/theme.ts';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['scripts/preview.tsx'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', jsx: 'automatic', charset: 'utf8',
  logOverride: { 'empty-import-meta': 'silent' }, external: ['module', 'fs', 'path', 'crypto'],
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_PREVIEW': '"1"', 'process.env.NEXT_PUBLIC_BASE': '""', 'process.env.NEXT_PUBLIC_ASK_URL': '""', 'process.env.NEXT_PUBLIC_GOOGLE_ID': '""' } });
// В браузере нет process: одна забытая переменная оставляет пустую страницу
const forgotten = r.outputFiles[0].text.match(/process\.env\.(NEXT_PUBLIC|SITE)_\w+/);
if (forgotten) throw new Error('Добавьте в define: ' + forgotten[0]);
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync('app/globals.css', 'utf8');
mkdirSync('dist', { recursive: true });
execFileSync('node', ['scripts/copy-vendor.mjs', 'dist/vendor']);
writeFileSync('dist/index.html', `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Tiyn</title>
<meta name="claude:search" content="Рабочая веб-версия Tiyn, приложения для учёта личных финансов на телефоне. Здесь загружают PDF-выписки Kaspi и Halyk и получают полный разбор месяца, записывают наличные и чеки, ведут лимиты, регулярные платежи и долги. Интерфейс на русском и казахском. Наверху ночное небо, край планеты и солнце на линии трат, ниже белые карточки, кольцо категорий и цветные значки, есть тёмная тема и вид для компьютера. Expense tracker, budget app.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700&family=Unbounded:wght@600&display=swap">
<meta name="theme-color" content="#0B1240"><script>${THEME_SCRIPT}</script><style>${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`);
console.log('dist/index.html', Math.round(js.length / 1024) + ' КБ');
