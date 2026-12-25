// Собирает то же приложение в один HTML-файл, чтобы показывать его без сервера
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['scripts/preview.tsx'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', jsx: 'automatic', charset: 'utf8',
  define: { 'process.env.NODE_ENV': '"production"', 'process.env.NEXT_PUBLIC_PREVIEW': '"1"' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync('app/globals.css', 'utf8');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><title>Tiyn</title>
<meta name="claude:search" content="Рабочая веб-версия Tiyn, приложения для учёта личных финансов на телефоне. Здесь записывают расходы и доходы, смотрят операции, аналитику по категориям и лимиты. Светлый интерфейс с тёмно-синей карточкой и золотой монетой. Expense tracker, budget app.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Golos+Text:wght@400;500;600;700&family=Unbounded:wght@600&display=swap">
<style>${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`);
console.log('dist/index.html', Math.round(js.length / 1024) + ' КБ');
