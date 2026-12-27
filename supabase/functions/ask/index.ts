/*
 * Сервер ИИ-помощника Tiyn: одна функция Supabase. Проверяет вход через Google, считает лимит и передаёт вопрос Claude.
 * Ключ Claude хранится в секретах Supabase и на сайт не попадает. Вопросы и сводки не сохраняются.
 */
import Anthropic from 'npm:@anthropic-ai/sdk@1.25.0';
import { createRemoteJWKSet, jwtVerify, SignJWT } from 'npm:jose@6';
import postgres from 'npm:postgres@3';
import { marked, rules, type Lang } from './rules.ts';

const env = (k: string, d = '') => Deno.env.get(k) || d;
const LIMIT = Number(env('AI_WEEK_LIMIT', '3')), TRIES = Number(env('AI_WEEK_TRIES', '10')), DAY = Number(env('AI_DAY_CAP', '200'));
const MODEL = env('AI_MODEL', 'claude-haiku-5-5'), GOOGLE = env('GOOGLE_CLIENT_ID');
const ORIGINS = env('SITE_ORIGINS', 'https://ownes11.github.io').split(',').map(x => x.trim());
const MAX = { q: 500, data: 60_000, past: 4, turn: 6_000, body: 400_000 };

const sql = postgres(env('SUPABASE_DB_URL'), { max: 2, prepare: false, idle_timeout: 20 });
const keys = createRemoteJWKSet(new URL(env('GOOGLE_JWKS_URL', 'https://www.googleapis.com/oauth2/v3/certs')));
const claude = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY', 'none'), maxRetries: 1, timeout: 100_000 });

const utf = new TextEncoder();
let secret: Promise<Uint8Array<ArrayBuffer>> | null = null;
const getSecret = () => (secret ??= sql`select secret from ai.setup`.then(r => utf.encode(r[0].secret) as Uint8Array<ArrayBuffer>).catch(e => { secret = null; throw e; }));
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
/** Отпечаток аккаунта: по нему видно, что это тот же человек, но не видно, кто он */
async function print(sub: string) {
  const k = await crypto.subtle.importKey('raw', await getSecret(), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, utf.encode('google:' + sub)));
}

class Fail extends Error { constructor(public code: string, public status = 400) { super(code); } }
async function left(who: string) {
  const [r] = await sql`select ai.used(${who}) as used, to_char((ai.week_start() + interval '7 days 5 hours') at time zone 'UTC', 'YYYY-MM-DD') as next`;
  return { left: Math.max(0, LIMIT - r.used), limit: LIMIT, next: r.next as string };
}
async function who(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  try { return (await jwtVerify(token, await getSecret(), { issuer: 'tiyn', audience: 'ask' })).payload.sub!; } catch { throw new Fail('login', 401); }
}

async function login(b: Record<string, unknown>) {
  if (!GOOGLE) throw new Fail('setup', 503);
  let sub: string;
  try {
    const { payload } = await jwtVerify(String(b.credential), keys, { audience: GOOGLE, issuer: ['https://accounts.google.com', 'accounts.google.com'] });
    if (!payload.sub || typeof b.nonce !== 'string' || payload.nonce !== b.nonce) throw 0;
    sub = payload.sub;
  } catch { throw new Fail('google', 401); }
  const id = await print(sub);
  const token = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(id).setIssuer('tiyn').setAudience('ask').setIssuedAt().setExpirationTime('90d').sign(await getSecret());
  return { token, ...(await left(id)) };
}

const text = (x: unknown, max: number) => { if (typeof x !== 'string' || !x.trim() || x.length > max) throw new Fail('bad'); return x; };
function why(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.NotFoundError) return 'setup';
  if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError) return 'overloaded';
  if (e instanceof Anthropic.APIConnectionError) return 'overloaded';
  return 'upstream_error';
}

async function ask(me: string, b: Record<string, unknown>, head: HeadersInit) {
  if (!env('ANTHROPIC_API_KEY')) throw new Fail('setup', 503);
  const lang: Lang = b.lang === 'kk' ? 'kk' : 'ru', q = text(b.q, MAX.q), data = text(b.data, MAX.data);
  const past = (Array.isArray(b.past) ? b.past : []).slice(-MAX.past).flatMap(x => [{ role: 'user' as const, content: text(x?.sent, MAX.q) }, { role: 'assistant' as const, content: text(x?.a, MAX.turn) }]);
  const [slot] = await sql`select * from ai.take(${me}, ${LIMIT}, ${TRIES}, ${DAY})`;
  if (slot.why) return Response.json({ error: slot.why, ...(await left(me)) }, { status: 429, headers: head });

  const set = (state: string, u?: Anthropic.Usage) => sql`update ai.questions set state = ${state}, tokens_in = coalesce(${u?.input_tokens ?? null}, tokens_in), tokens_out = coalesce(${u?.output_tokens ?? null}, tokens_out) where id = ${slot.id}`;
  const stream = claude.messages.stream({
    model: MODEL, max_tokens: 6000, output_config: { effort: 'medium' }, system: rules(lang),
    messages: [{ role: 'user', content: `Сводка из приложения:\n${data}` }, ...past, { role: 'user', content: q }],
  });
  let gone = false, paid = false;
  const body = new ReadableStream<Uint8Array>({
    async start(out) {
      const send = (x: unknown) => { if (!gone) out.enqueue(utf.encode(JSON.stringify(x) + '\n')); };
      let all = '';
      try {
        for await (const e of stream) {
          if (e.type !== 'content_block_delta' || e.delta.type !== 'text_delta') continue;
          all += e.delta.text;
          const m = marked(all);
          if (!m.text) continue;
          // Списываем до первого слова: закрыть страницу посреди ответа и не потратить вопрос нельзя
          if (!paid && !m.off) { paid = true; await set('done'); }
          send({ text: m.text });
        }
        const end = await stream.finalMessage(), m = marked(all);
        if (end.stop_reason === 'refusal' || !m.text) { await set('off', end.usage); send({ error: end.stop_reason === 'refusal' ? 'refused' : 'empty_completion', ...(await left(me)) }); }
        else { await set(m.off ? 'off' : 'done', end.usage); send({ done: true, text: m.text, off: m.off, cut: end.stop_reason === 'max_tokens', ...(await left(me)) }); }
      } catch (e) {
        // Человек ушёл сам или сломалось у нас: возвращаем вопрос только во втором случае
        if (!(gone && paid)) await set('failed').catch(() => {});
        if (!gone) { console.error('claude', e instanceof Anthropic.APIError ? e.status : '', e instanceof Error ? e.name : ''); send({ error: why(e), ...(await left(me).catch(() => ({}))) }); }
      } finally { if (!gone) out.close(); }
    },
    cancel() { gone = true; stream.abort(); },
  });
  return new Response(body, { headers: { ...head, 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' } });
}

Deno.serve(async req => {
  const from = req.headers.get('origin') ?? '', ok = ORIGINS.includes(from);
  const head: Record<string, string> = { vary: 'origin', ...(ok ? { 'access-control-allow-origin': from, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400' } : {}) };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: head });
  try {
    if (!ok || req.method !== 'POST') throw new Fail('bad', 403);
    const raw = await req.text();
    if (raw.length > MAX.body) throw new Fail('bad', 413);
    let b: Record<string, unknown>;
    try { b = JSON.parse(raw); } catch { throw new Fail('bad'); }
    if (b?.act === 'login') return Response.json(await login(b), { headers: head });
    const me = await who(req);
    if (b?.act === 'left') return Response.json(await left(me), { headers: head });
    if (b?.act === 'ask') return await ask(me, b, head);
    throw new Fail('bad');
  } catch (e) {
    if (!(e instanceof Fail)) console.error('ask', e instanceof Error ? e.name + ' ' + e.message : e);
    return Response.json({ error: e instanceof Fail ? e.code : 'server' }, { status: e instanceof Fail ? e.status : 500, headers: head });
  }
});
