/*
 * Проверка сервера ИИ-помощника без настоящих ключей: вместо Google и Claude отвечают подставные серверы.
 * Нужны Deno и пустая база PostgreSQL с миграцией 0002_ask.sql:
 *   DENO=deno DB=postgres://postgres@127.0.0.1:5432/postgres node scripts/check-ask.mjs
 * --serve оставляет сервер работать, чтобы открыть с ним сайт.
 */
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { generateKeyPairSync, sign } from 'node:crypto';
import assert from 'node:assert/strict';

const DB = process.env.DB, SERVE = process.argv.includes('--serve'), ORIGIN = 'http://127.0.0.1:8140', PORT = 8790;
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const b64 = x => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
export const google = (sub, nonce, x = {}) => { const s = `${b64({ alg: 'RS256', kid: 'k' })}.${b64({ iss: 'https://accounts.google.com', aud: 'cid', sub, nonce, email: 'a@example.com', iat: Date.now() / 1e3 | 0, exp: (Date.now() / 1e3 | 0) + 600, ...x })}`; return `${s}.${sign('RSA-SHA256', Buffer.from(s), privateKey).toString('base64url')}`; };
const db = q => execFileSync('psql', [DB, '-Atc', q]).toString().trim();

const seen = [];
const fake = createServer(async (req, res) => {
  if (req.url === '/certs') return res.end(JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k', alg: 'RS256', use: 'sig' }] }));
  if (req.url.startsWith('/token')) { const u = new URL(req.url, 'http://x'); res.setHeader('access-control-allow-origin', '*'); return res.end(google(u.searchParams.get('sub'), u.searchParams.get('nonce'))); }
  let b = ''; for await (const c of req) b += c;
  b = JSON.parse(b); seen.push({ b, key: req.headers['x-api-key'] ?? req.headers.authorization, h: Object.keys(req.headers) });
  const q = b.messages.at(-1).content, err = (s, type) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify({ type: 'error', error: { type, message: 'x' } })); };
  if (/СБОЙ/.test(q)) return err(400, 'invalid_request_error');
  if (/КЛЮЧ/.test(q)) return err(401, 'authentication_error');
  const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify({ type: event, ...data })}\n\n`), wait = ms => new Promise(r => setTimeout(r, ms));
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  const off = /погод/i.test(q), stop = /ОТКАЗ/.test(q) ? 'refusal' : 'end_turn';
  const text = stop === 'refusal' ? '' : off ? '[НЕ ПО ТЕМЕ] Я отвечаю только по вашим тратам.' : 'Больше всего можно сэкономить на кафе: в этом месяце туда ушло заметно больше обычного.\n- Кофе с собой каждый день выходит примерно в 12 345 ₸.\n- Обеды можно брать из дома два раза в неделю.\n[[1, 2]]';
  send('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: b.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 1 } } });
  send('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
  for (const part of text.match(/[\s\S]{1,14}/g) ?? []) { send('content_block_delta', { index: 0, delta: { type: 'text_delta', text: part } }); await wait(/МЕДЛЕННО/.test(q) ? 250 : SERVE ? 60 : 2); if (/ОБРЫВ/.test(q)) return res.destroy(); }
  send('content_block_stop', { index: 0 }); send('message_delta', { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 50 } }); send('message_stop', {}); res.end();
}).listen(8791, '127.0.0.1');

const deno = spawn(process.env.DENO ?? 'deno', ['run', '-A', '--node-modules-dir=none', 'supabase/functions/ask/index.ts'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, DENO_SERVE_ADDRESS: `tcp:127.0.0.1:${PORT}`, SUPABASE_DB_URL: DB, GOOGLE_CLIENT_ID: 'cid', GOOGLE_JWKS_URL: 'http://127.0.0.1:8791/certs', ANTHROPIC_API_KEY: 'sk-secret-test', ANTHROPIC_BASE_URL: 'http://127.0.0.1:8791', SITE_ORIGINS: ORIGIN } });
let log = ''; for (const s of [deno.stdout, deno.stderr]) s.on('data', x => { log += x; });
const U = `http://127.0.0.1:${PORT}`;
const call = (body, token, h = {}, o = {}) => fetch(U, { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}), ...h }, body: typeof body === 'string' ? body : JSON.stringify(body), ...o });
const enter = async sub => (await call({ act: 'login', credential: google(sub, 'n'), nonce: 'n' })).json();
const ask = async (q, token, x = {}) => { const r = await call({ act: 'ask', q, data: 'Сегодня: 2026-12-27', past: [], lang: 'ru', ...x }, token), l = (await r.text()).trim().split('\n').map(s => JSON.parse(s)); return { status: r.status, lines: l, end: l.at(-1) }; };
const checks = {
  async 'вход: чужая подпись, другой сайт, другой nonce и просроченный токен не проходят'() {
    for (const c of [google('a', 'n').slice(0, -8) + 'AAAAAAAA', google('a', 'n', { aud: 'other' }), google('a', 'zzz'), google('a', 'n', { exp: 1 }), google('a', 'n', { iss: 'https://evil' }), 'x']) assert.equal((await call({ act: 'login', credential: c, nonce: 'n' })).status, 401);
    const s = await enter('a'); assert.equal(s.left, 3); assert.equal(s.limit, 3); assert.equal(new Date(s.next).getUTCDay(), 1);
  },
  async 'без входа, с чужого сайта и с испорченным входом не отвечает'() {
    const { token } = await enter('b');
    assert.equal((await ask('В', '')).status, 401); assert.equal((await ask('В', token.slice(0, -3) + 'abc')).status, 401);
    assert.equal((await call({ act: 'left' }, token, { origin: 'https://evil.example' })).status, 403); assert.equal((await call('{', token)).status, 400);
    const pre = await fetch(U, { method: 'OPTIONS', headers: { origin: ORIGIN } }); assert.equal(pre.status, 204); assert.equal(pre.headers.get('access-control-allow-origin'), ORIGIN);
  },
  async 'три вопроса, потом отказ; второй вход тем же аккаунтом лимит не сбрасывает'() {
    const { token } = await enter('c');
    for (const n of [2, 1, 0]) { const r = await ask('На чём сэкономить?', token); assert.equal(r.end.done, true); assert.equal(r.end.left, n); assert.ok(r.lines.length > 5); }
    const r = await ask('Ещё?', token); assert.equal(r.status, 429); assert.equal(r.end.error, 'limit');
    const again = await enter('c'); assert.equal(again.left, 0); assert.equal((await ask('Ещё?', again.token)).end.error, 'limit');
    assert.equal((await enter('d')).left, 3);
  },
  async 'десять вопросов одновременно: проходят ровно три'() {
    const { token } = await enter('e'), r = await Promise.all(Array.from({ length: 10 }, () => ask('На чём сэкономить?', token)));
    assert.equal(r.filter(x => x.end.done).length, 3); assert.equal(r.filter(x => x.end.error === 'limit').length, 7);
  },
  async 'ошибки, отказ и вопрос не по теме не списываются, но попыток всего десять'() {
    const { token } = await enter('f');
    for (const [q, code] of [['СБОЙ', 'upstream_error'], ['КЛЮЧ', 'setup'], ['ОТКАЗ', 'refused'], ['ОБРЫВ', null]]) { const r = await ask(q, token); assert.ok(r.end.error, q); if (code) assert.equal(r.end.error, code); assert.equal(r.end.left, 3, q); }
    const w = await ask('Какая погода?', token); assert.equal(w.end.off, true); assert.equal(w.end.left, 3); assert.ok(!w.lines.some(l => /НЕ ПО ТЕМЕ/.test(l.text)));
    for (let i = 0; i < 5; i++) await ask('Какая погода?', token);
    assert.equal((await ask('На чём сэкономить?', token)).end.error, 'tries');
  },
  async 'закрыл страницу посреди ответа: вопрос списан'() {
    const { token } = await enter('g'), c = new AbortController(), r = await call({ act: 'ask', q: 'МЕДЛЕННО', data: 'x', past: [], lang: 'ru' }, token, {}, { signal: c.signal });
    await r.body.getReader().read(); c.abort(); await new Promise(r => setTimeout(r, 700));
    assert.equal((await (await call({ act: 'left' }, token)).json()).left, 2);
  },
  async 'слишком длинный вопрос и сводка не проходят и не списываются'() {
    const { token } = await enter('h');
    for (const x of [{ q: 'а'.repeat(501) }, { data: 'а'.repeat(60001) }, { data: '' }, { past: [{ sent: 1 }] }]) assert.equal((await call({ act: 'ask', q: 'В', data: 'x', past: [], ...x }, token)).status, 400);
    assert.equal((await (await call({ act: 'left' }, token)).json()).left, 3);
  },
  async 'новая неделя возвращает вопросы'() {
    db("update ai.questions set at = ai.week_start() - interval '1 second'");
    assert.equal((await enter('c')).left, 3);
  },
  async 'правила ставит сервер, ключ наружу не попадает, личного в базе нет'() {
    const x = seen.find(s => s.b.messages.at(-1).content.startsWith('На чём')); assert.match(x.b.system, /Только из сводки/); assert.equal(x.b.model, 'claude-haiku-5-5'); assert.ok(x.key?.endsWith('sk-secret-test'), String(x.h)); assert.equal(x.b.stream, true);
    const all = db('select json_agg(q) from ai.questions q'); assert.ok(!/example|сэконом|Сегодня/.test(all)); assert.match(JSON.parse(all)[0].who, /^[0-9a-f]{64}$/); assert.ok(!/sk-secret|a@example/.test(log), log);
    assert.equal(db("select has_schema_privilege('public', 'ai', 'usage')"), 'f');
  },
};
let bad = 0;
try {
  for (let i = 0; i < 100; i++) { try { await fetch(U); break; } catch { await new Promise(r => setTimeout(r, 200)); } }
  if (SERVE) { console.log('готово', U); await new Promise(r => process.once('SIGTERM', r)); }
  else { db('delete from ai.questions'); for (const [n, f] of Object.entries(checks)) try { await f(); console.log('ok', n); } catch (e) { bad++; console.log('НЕТ', n, '\n', e.message, e.stack.split('\n').find(x => x.includes('check-ask'))); } if (bad) console.log(log); }
} finally { deno.kill(); fake.closeAllConnections(); fake.close(); }
process.exitCode = bad ? 1 : 0;
