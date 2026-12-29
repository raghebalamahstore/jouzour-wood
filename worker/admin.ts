import type { Env } from './index';
import { ready } from './db';

// One admin, with one password. The cookie holds its end date, signed with the password

const days = 30;
const tries = 5;
const pause = 15 * 60_000;
const name = '__Host-admin';
const rules = 'Path=/; HttpOnly; Secure; SameSite=Strict';
export const signedOut = `${name}=; ${rules}; Max-Age=0`;

const good = (password?: string) => (password && password.length >= 12 ? password : null);

async function sign(text: string, secret: string) {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', bytes.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  const signed = new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes.encode(text)));
  return Array.from(signed, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Takes the same time for every wrong answer
function same(a: string, b: string) {
  let different = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) different |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return different === 0;
}

// /admin is easy to guess, so the shop chooses its own address
export function isAddress(typed: string | null | undefined, env: Env) {
  const address = env.ADMIN_ADDRESS?.trim();
  return Boolean(address && /^[\w-]{8,60}$/.test(address) && typed && same(typed, address));
}

export async function isAdmin(request: Request, env: Env) {
  const password = good(env.ADMIN_PASSWORD);
  const cookie = (request.headers.get('Cookie') ?? '').split(/;\s*/).find((part) => part.startsWith(`${name}=`));
  if (!password || !cookie) return false;
  const [end, signature = ''] = cookie.slice(name.length + 1).split('.');
  return same(await sign(`admin until ${end}`, password), signature) && Number(end) > Date.now();
}

type Json = (body: unknown, status?: number, headers?: Record<string, string>) => Response;

export async function login(request: Request, env: Env, json: Json) {
  const password = good(env.ADMIN_PASSWORD);
  if (!password) return json({ error: 'setup' }, 503);
  await ready(env.DB);
  const now = Date.now();
  // The address of the visitor is not kept, only a code made from it, for 15 minutes
  const who = await sign(`visitor ${request.headers.get('CF-Connecting-IP') ?? ''}`, password);
  await env.DB.prepare('DELETE FROM tries WHERE at < ?')
    .bind(now - pause)
    .run();
  // Counted first, so many tries at the same moment do not slip through
  const row = await env.DB.prepare(
    'INSERT INTO tries (who, count, at) VALUES (?, 1, ?) ON CONFLICT (who) DO UPDATE SET count = count + 1 RETURNING count',
  )
    .bind(who, now)
    .first<{ count: number }>();
  if (!row || row.count > tries) return json({ error: 'wait' }, 429);

  const body = (await request.json().catch(() => null)) as { password?: unknown } | null;
  const typed = typeof body?.password === 'string' ? body.password : '';
  if (!same(await sign(typed, password), await sign(password, password))) return json({ error: 'password' }, 401);

  await env.DB.prepare('DELETE FROM tries WHERE who = ?').bind(who).run();
  const end = now + days * 86_400_000;
  const cookie = `${name}=${end}.${await sign(`admin until ${end}`, password)}; ${rules}; Max-Age=${days * 86_400}`;
  return json({}, 200, { 'Set-Cookie': cookie });
}
