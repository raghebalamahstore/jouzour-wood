import type { D1Database, Fetcher } from '@cloudflare/workers-types';
import type { Catalog } from '../shared/shop';
import { readTheme } from '../shared/theme';
import * as admin from './admin';
import * as db from './db';
import { document, robots, sitemap } from './pages';

export type Env = {
  DB: D1Database;
  ASSETS: Fetcher;
  // Set in Cloudflare: Settings, Variables and Secrets
  ADMIN_PASSWORD?: string;
  // The secret end of the address of the admin page, 8 letters, digits or - at least
  ADMIN_ADDRESS?: string;
};

const safety = {
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000',
};

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { ...safety, 'Cache-Control': 'no-store', ...headers } });
const text = (body: string, type: string, status = 200, headers: Record<string, string> = {}) =>
  new Response(body, {
    status,
    headers: { ...safety, 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-cache', ...headers },
  });

async function change(request: Request, env: Env, path: string): Promise<Response> {
  const { method } = request;
  if (!admin.isAddress(request.headers.get('X-Admin-Address'), env)) return json({ error: 'missing' }, 404);
  if (method !== 'GET') {
    // Another website cannot send this for the admin
    const type = request.headers.get('Content-Type') ?? '';
    if (request.headers.get('Origin') !== new URL(request.url).origin || !type.startsWith('application/json'))
      return json({ error: 'origin' }, 403);
  }
  if (path === 'login' && method === 'POST') return admin.login(request, env, json);
  if (path === 'logout' && method === 'POST') return json({}, 200, { 'Set-Cookie': admin.signedOut });
  if (!(await admin.isAdmin(request, env))) return json({ error: 'signin' }, 401);
  if (path === 'me' && method === 'GET') return json({});

  const [list, id, part, ...rest] = path.split('/');
  // A name of a problem, or what was saved
  const answer = (result: string | object | null) =>
    typeof result === 'string'
      ? json({ error: result }, result === 'missing' ? 404 : result === 'full' ? 409 : 400)
      : json(result ?? {});

  if (path === 'pictures' && method === 'POST') {
    const body = (await request.json().catch(() => null)) as { photo?: unknown } | null;
    return answer(await db.addPicture(env.DB, body?.photo));
  }
  if (path === 'info' && method === 'PUT') {
    const checked = db.checkInfo(await request.json().catch(() => null));
    return answer('error' in checked ? checked.error : await db.saveInfo(env.DB, checked.info));
  }
  if (list === 'categories' && !part) {
    if (method === 'DELETE' && id) return answer(await db.removeCategory(env.DB, id));
    const body = await request.json().catch(() => null);
    if (method === 'PUT' && !id)
      return answer(await db.sortCategories(env.DB, (body as { ids?: unknown } | null)?.ids));
    if (method !== 'POST' && method !== 'PUT') return json({ error: 'missing' }, 404);
    if (method === 'POST' && id) return json({ error: 'missing' }, 404);
    const checked = db.checkCategory(body);
    return answer('error' in checked ? checked.error : await db.saveCategory(env.DB, checked.category, id));
  }
  if (list !== 'products' || rest.length) return json({ error: 'missing' }, 404);
  if (method === 'DELETE' && id && !part)
    return (await db.remove(env.DB, id)) ? json({}) : json({ error: 'missing' }, 404);

  const body = await request.json().catch(() => null);
  if (method === 'PUT' && id && part === 'state') {
    const state = db.checkState((body as { state?: unknown } | null)?.state);
    if (!state) return json({ error: 'input' }, 400);
    return (await db.setState(env.DB, id, state)) ? json({}) : json({ error: 'missing' }, 404);
  }
  if ((method === 'POST' && !id) || (method === 'PUT' && id && !part)) {
    const checked = db.checkProduct(body);
    if ('error' in checked) return json(checked, 400);
    return answer(await db.save(env.DB, checked.product, id));
  }
  return json({ error: 'missing' }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    try {
      if (pathname.startsWith('/api/admin/')) return await change(request, env, pathname.slice(11));
      if (pathname === '/api/catalog') return json(await db.catalog(env.DB));
      if (pathname.startsWith('/picture/')) {
        const picture = await db.picture(env.DB, pathname.slice(9));
        if (!picture) return text('', 'text/plain', 404);
        // A new picture gets a new address, so this one never changes
        return new Response(picture.data, {
          headers: { ...safety, 'Content-Type': picture.type, 'Cache-Control': 'public, max-age=31536000, immutable' },
        });
      }
    } catch (error) {
      console.error(error);
      // The reason, so a problem with the database can be found from the browser
      return json({ error: 'server', reason: String(error) }, 503);
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return text('', 'text/plain', 405);
    if (pathname === '/robots.txt') return text(robots(url.origin), 'text/plain');
    // Files such as the icon
    if (/\.(svg|jpg|webp|png|ico)$/.test(pathname))
      return (await env.ASSETS.fetch(request as never)) as unknown as Response;

    // Without its list the page still opens, and asks for the list again itself
    let list: Catalog | null = null;
    try {
      list = await db.catalog(env.DB);
    } catch (error) {
      console.error(error);
    }
    if (pathname === '/sitemap.xml') return text(sitemap(url.origin, list?.products ?? []), 'application/xml');
    const shell = await (await env.ASSETS.fetch(new URL('/index.html', url) as never)).text();
    const { html, status, hidden } = document(
      shell,
      url,
      list,
      readTheme(request.headers.get('Cookie')),
      admin.isAddress(url.pathname.split('/').pop(), env),
    );
    return text(html, 'text/html', status, hidden ? { 'X-Robots-Tag': 'noindex' } : {});
  },
};
