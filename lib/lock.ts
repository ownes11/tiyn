/**
 * Код-пароль профиля. Данные шифруются ключом, который получается из кода, поэтому без кода их не открыть даже через инструменты браузера.
 * Код короткий, так что это защита от чужих глаз, а не от взломщика, у которого есть время перебирать варианты.
 */
const ROUNDS = 250_000;
const b64 = (a: ArrayBuffer | Uint8Array) => { const u = a instanceof Uint8Array ? a : new Uint8Array(a); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const bytes = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export interface Sealed { sealed: 1; salt: string; iv: string; data: string }
export interface Key { salt: string; key: CryptoKey }
export const isSealed = (x: unknown): x is Sealed => !!x && typeof x === 'object' && (x as Sealed).sealed === 1;
/** Шифрование работает только на защищённых страницах (https) */
export const canLock = () => typeof crypto !== 'undefined' && !!crypto.subtle;

export async function makeKey(pin: string, salt = b64(crypto.getRandomValues(new Uint8Array(16)))): Promise<Key> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey']);
  return { salt, key: await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: ROUNDS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
}
export async function seal(text: string, k: Key): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { sealed: 1, salt: k.salt, iv: b64(iv), data: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k.key, new TextEncoder().encode(text))) };
}
/** Неверный код даёт ошибку: AES-GCM проверяет целостность сам */
export const open = async (s: Sealed, k: Key) => new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(s.iv) }, k.key, bytes(s.data)));

/** Сколько ждать после n неверных попыток подряд, в секундах: первые четыре без задержки */
export const pause = (n: number) => (n < 5 ? 0 : Math.min(3600, 30 * 2 ** (n - 5)));
