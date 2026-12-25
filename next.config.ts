import type { NextConfig } from 'next';

/**
 * SITE_BASE задаёт сборка для GitHub Pages (.github/workflows/site.yml): сайт там без сервера
 * и лежит в папке с именем репозитория. Без неё получается обычное приложение Next.js.
 */
const base = process.env.SITE_BASE;
export default {
  ...(base === undefined ? {} : { output: 'export', basePath: base }),
  env: { NEXT_PUBLIC_BASE: base ?? '' },
} satisfies NextConfig;
