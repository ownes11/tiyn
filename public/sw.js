// Сеть в первую очередь, сохранённая копия — когда интернета нет
const C = 'tiyn-v6', SHARE = 'tiyn-share';
// Папка сайта. Адреса считаем от неё: на GitHub Pages сайт лежит не в корне
const BASE = new URL('./', self.location).pathname;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('tiyn-') && x !== C && x !== SHARE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // «Поделиться» в приложении банка: файл кладём рядом и открываем экран выписок. На сервер он не уходит.
  if (e.request.method === 'POST' && u.pathname === BASE + 'share') {
    e.respondWith((async () => {
      const files = (await e.request.formData()).getAll('files'), c = await caches.open(SHARE);
      await Promise.all(files.map((f, i) => c.put(BASE + 'share/' + i, new Response(f, { headers: { 'x-name': encodeURIComponent(f.name) } }))));
      return Response.redirect(BASE + '#upload', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(BASE) || u.pathname.startsWith(BASE + 'api/')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request)) ?? (e.request.mode === 'navigate' ? await caches.match(BASE) : undefined) ?? Response.error()));
});
