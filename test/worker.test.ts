// @vitest-environment node
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import {
  Catalog,
  orderMessage,
  Product,
  readPhone,
  sections,
  similarMessage,
  starterInfo,
  whatsapp,
} from '../shared/shop';
import { starter, starterCategories } from '../shared/starter';
import worker, { Env } from '../worker/index';

const site = 'https://shop.test';
const password = 'a long test password';
const secret = 'workshop-7k2m9q';
const page =
  '<html lang="ar" dir="rtl"><head><meta name="theme-color" content="#ffffff"><!--head--></head><body><!--data--></body></html>';
const png = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]).toString('base64')}`;
const lamp = { ...starter[0], id: undefined, name: { ar: 'جديدة', en: 'New' } };

const upload = async (cookie: string, photo: unknown = png) =>
  ((await (await ask('/api/admin/pictures', { body: { photo }, cookie })).json()) as { photo: string }).photo;

let proxy: Awaited<ReturnType<typeof getPlatformProxy<{ DB: Env['DB'] }>>>;
let env: Env;
// The same database, seen by a server that has just started
const freshServer = () => {
  const { DB } = proxy.env;
  return {
    prepare: (text: string) => DB.prepare(text),
    batch: (all: never[]) => DB.batch(all),
  } as unknown as Env['DB'];
};

beforeAll(async () => {
  proxy = await getPlatformProxy({ configPath: 'test/wrangler.jsonc', persist: false });
});
afterAll(() => proxy.dispose());
beforeEach(async () => {
  for (const table of ['products', 'categories', 'settings', 'pictures', 'tries', 'done'])
    await proxy.env.DB.prepare(`DROP TABLE IF EXISTS ${table}`).run();
  env = {
    DB: freshServer(),
    ASSETS: { fetch: async () => new Response(page) } as unknown as Env['ASSETS'],
    ADMIN_PASSWORD: password,
    ADMIN_ADDRESS: secret,
  };
});

type Options = { method?: string; body?: unknown; cookie?: string; headers?: Record<string, string> };
const ask = (path: string, { method, body, cookie, headers }: Options = {}) =>
  worker.fetch(
    new Request(site + path, {
      method: method ?? (body === undefined ? 'GET' : 'POST'),
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        ...(method || body !== undefined ? { Origin: site, 'Content-Type': 'application/json' } : {}),
        'X-Admin-Address': secret,
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers,
      },
    }),
    env,
  );
const catalog = async () => (await (await ask('/api/catalog')).json()) as Catalog;
const products = async () => (await catalog()).products;
async function signIn() {
  const answer = await ask('/api/admin/login', { body: { password } });
  expect(answer.status).toBe(200);
  return answer.headers.get('Set-Cookie')!.split(';')[0];
}

test('starts with all the pieces, each with a picture and both languages', async () => {
  const list = await products();
  expect(list).toHaveLength(36);
  expect(new Set(list.map((p) => p.id)).size).toBe(36);
  for (const p of starter) {
    expect(existsSync(`public${p.photo}`), p.photo).toBe(true);
    expect(p.name.ar && p.name.en && p.text.ar && p.text.en).toBeTruthy();
  }
});

test('only the boards have sizes', () => {
  for (const p of starter) expect(p.twoSizes, p.id).toBe(p.type === 'board');
});

test('every lamp is one of a kind, and the sections are the ones the shop asked for', () => {
  expect(starter.filter((p) => p.type === 'lamp').every((p) => p.kind === 'one')).toBe(true);
  const parts = sections(starterCategories).map((s) => s.ids);
  expect(parts).toEqual([['lamp'], ['board'], ['knives'], ['clock'], ['decor'], ['racket']]);
  expect(starter.every((p) => parts.flat().includes(p.type))).toBe(true);
});

test('a deleted piece does not come back', async () => {
  const cookie = await signIn();
  expect((await ask('/api/admin/products/axe-lamp', { method: 'DELETE', cookie })).status).toBe(200);
  // A new visitor, on a server that has just started
  env.DB = freshServer();
  expect((await products()).some((p) => p.id === 'axe-lamp')).toBe(false);
  expect((await ask('/api/admin/products/axe-lamp', { method: 'DELETE', cookie })).status).toBe(404);
});

test('visitors cannot change anything', async () => {
  await products();
  for (const [path, method, body] of [
    ['/api/admin/products', 'POST', lamp],
    ['/api/admin/products/axe-lamp', 'PUT', lamp],
    ['/api/admin/products/axe-lamp/state', 'PUT', { state: 'sold' }],
    ['/api/admin/products/axe-lamp', 'DELETE', {}],
    ['/api/admin/categories', 'POST', { name: { ar: 'x', en: '' }, text: { ar: '', en: '' }, under: null }],
    ['/api/admin/categories/clock', 'DELETE', {}],
    ['/api/admin/pictures', 'POST', { photo: png }],
    ['/api/admin/info', 'PUT', starterInfo],
    ['/api/admin/me', 'GET', undefined],
  ] as const) {
    expect((await ask(path, { method, body })).status, path).toBe(401);
    expect((await ask(path, { method, body, cookie: '__Host-admin=9999999999999.AAAA' })).status, path).toBe(401);
  }
  expect((await products()).find((p) => p.id === 'axe-lamp')?.state).toBe('available');
});

test('the admin adds, changes, sells and deletes a piece', async () => {
  const cookie = await signIn();
  const made = await ask('/api/admin/products', { body: { ...lamp, photo: await upload(cookie) }, cookie });
  expect(made.status).toBe(200);
  const { id, photo } = (await made.json()) as Product;
  // The newest is first
  expect((await products())[0]).toMatchObject({ id, name: { en: 'New' }, state: 'available' });

  const picture = await ask(photo);
  expect(picture.headers.get('Content-Type')).toBe('image/png');
  expect((await picture.arrayBuffer()).byteLength).toBe(11);

  expect(
    (await ask(`/api/admin/products/${id}/state`, { method: 'PUT', body: { state: 'sold' }, cookie })).status,
  ).toBe(200);
  const change = { ...lamp, photo, state: 'sold', name: { ar: 'اسم آخر', en: '' }, price: 4500 };
  expect((await ask(`/api/admin/products/${id}`, { method: 'PUT', body: change, cookie })).status).toBe(200);
  expect((await products())[0]).toMatchObject({
    id,
    photo,
    name: { ar: 'اسم آخر', en: '' },
    state: 'sold',
    price: 4500,
  });

  // More pictures, and another first one. A picture that nobody uses is thrown away
  const [second, third] = [await upload(cookie), await upload(cookie)];
  const put = (body: unknown) => ask(`/api/admin/products/${id}`, { method: 'PUT', body, cookie });
  expect((await put({ ...change, photo: second, more: [photo, third] })).status).toBe(200);
  expect((await products())[0]).toMatchObject({ photo: second, more: [photo, third] });
  for (const one of [photo, second, third]) expect((await ask(one)).status).toBe(200);
  await put({ ...change, photo: second, more: [third] });
  expect((await ask(photo)).status).toBe(404);
  expect((await ask(third)).status).toBe(200);
  // It is gone, so it cannot come back
  expect((await put({ ...change, photo: second, more: [photo] })).status).toBe(400);
  await ask(`/api/admin/products/${id}`, { method: 'DELETE', cookie });
  expect((await ask(second)).status).toBe(404);
});

test('the admin renames, adds, sorts and deletes categories', async () => {
  const cookie = await signIn();
  const send = (method: string, path: string, body: unknown = {}) =>
    ask(`/api/admin/categories${path}`, { method, body, cookie });
  const words = (ar: string, under: string | null = null) => ({
    name: { ar, en: '' },
    text: { ar: '', en: '' },
    under,
  });
  const ids = async () => (await catalog()).categories.map((c) => c.id);
  expect((await catalog()).categories).toEqual(starterCategories);

  // A new name keeps the pieces in it
  expect((await send('PUT', '/lamp', words('إضاءة'))).status).toBe(200);
  expect((await catalog()).categories[0]).toMatchObject({ id: 'lamp', name: { ar: 'إضاءة', en: '' } });
  expect((await products()).filter((p) => p.type === 'lamp')).toHaveLength(14);

  const { id } = (await (await send('POST', '', words('كراسي'))).json()) as { id: string };
  expect((await ids()).at(-1)).toBe(id);
  // A piece can go into it, and then it cannot be deleted
  const chair = (await (await ask('/api/admin/products', { body: { ...lamp, type: id }, cookie })).json()) as Product;
  const full = await send('DELETE', `/${id}`);
  expect(full.status).toBe(409);
  expect(await full.json()).toEqual({ error: 'full' });
  await ask(`/api/admin/products/${chair.id}`, { method: 'DELETE', cookie });

  const turned = [...(await ids())].reverse();
  expect((await send('PUT', '', { ids: turned })).status).toBe(200);
  expect(await ids()).toEqual(turned);
  for (const wrong of [undefined, [], turned.slice(1), turned.map(() => id)])
    expect((await send('PUT', '', { ids: wrong })).status).toBe(400);

  expect((await send('DELETE', `/${id}`)).status).toBe(200);
  expect((await send('DELETE', `/${id}`)).status).toBe(404);
  // It does not come back on a server that has just started
  env.DB = freshServer();
  expect(await ids()).toEqual(turned.slice(1));

  expect((await send('PUT', '/knives', words('سكاكين', 'board'))).status).toBe(200);
  // Now the boards have the knife holders below them: only one step deep, and never below itself
  for (const [path, body] of [
    ['/board', words('x', 'clock')],
    ['/clock', words('x', 'clock')],
    ['/clock', words('x', 'knives')],
    ['/clock', words('x', 'nothing')],
    ['/clock', words(' ')],
  ] as const)
    expect((await send('PUT', path, body)).status, JSON.stringify(body)).toBe(400);
  expect((await send('PUT', '/clock', words('ساعات', 'board'))).status).toBe(200);
  expect((await send('PUT', '/nothing', words('x'))).status).toBe(404);
  const lost = await ask('/api/admin/products', { body: { ...lamp, type: 'nothing' }, cookie });
  expect(await lost.json()).toEqual({ error: 'category' });
});

test('an update keeps the pieces and prices that are already there', async () => {
  // The database as the version before this one left it
  await products();
  const db = proxy.env.DB;
  await db.batch([
    db.prepare("UPDATE products SET price = 1200, state = 'sold' WHERE id = 'ring-lamp'"),
    db.prepare("DELETE FROM products WHERE id = 'axe-lamp'"),
    db.prepare('ALTER TABLE products DROP COLUMN more'),
    db.prepare("DELETE FROM done WHERE what = 'more pictures'"),
    db.prepare('DROP TABLE settings'),
  ]);
  env.DB = freshServer();
  const list = await products();
  expect(list).toHaveLength(35);
  expect(list.find((p) => p.id === 'ring-lamp')).toMatchObject({ price: 1200, state: 'sold', more: [] });
  // Two servers that start at the same moment
  await db.batch([
    db.prepare('ALTER TABLE products DROP COLUMN more'),
    db.prepare("DELETE FROM done WHERE what = 'more pictures'"),
  ]);
  const servers = [freshServer(), freshServer()].map((DB) => ({ ...env, DB }));
  const answers = await Promise.all(servers.map((e) => worker.fetch(new Request(`${site}/api/catalog`), e)));
  expect(answers.map((a) => a.status)).toEqual([200, 200]);
});

test('the admin changes the shop info', async () => {
  const cookie = await signIn();
  expect((await catalog()).info).toEqual(starterInfo);
  const put = (body: unknown) => ask('/api/admin/info', { method: 'PUT', body, cookie });
  const next = {
    ...starterInfo,
    phone: '03 123 456',
    instagram: 'https://www.instagram.com/jouzour.new/?hl=en',
    notice: { ar: 'مغلق هذا الأسبوع', en: '' },
    similar: false,
  };
  expect((await put(next)).status).toBe(200);
  expect((await catalog()).info).toEqual({ ...next, phone: '+961 3 123 456', instagram: 'jouzour.new' });
  const home = await (await ask('/')).text();
  expect(home).toContain('"telephone":"+9613123456"');
  expect((await put({ ...next, instagram: '' })).status).toBe(200);
  expect(await (await ask('/')).text()).not.toContain('sameAs');

  for (const [wrong, error] of [
    [{ phone: '12' }, 'phone'],
    [{ phone: null }, 'phone'],
    [{ instagram: 'a b' }, 'instagram'],
    [{ headline: { ar: ' ', en: '' } }, 'headline'],
    [{ hours: 'x' }, 'input'],
    [{ similar: 1 }, 'input'],
  ] as const) {
    const answer = await put({ ...next, ...wrong });
    expect(answer.status).toBe(400);
    expect(await answer.json()).toEqual({ error });
  }
});

test('a phone number always gets the code of its country', () => {
  for (const typed of [
    '71109205',
    '71 109 205',
    '071109205',
    '96171109205',
    '0096171109205',
    '+961-71-109-205',
    '٧١١٠٩٢٠٥',
  ])
    expect(readPhone(typed), typed).toBe('+961 71 109 205');
  expect(readPhone('03123456')).toBe('+961 3 123 456');
  expect(readPhone('+33612345678')).toBe('+33612345678');
  for (const wrong of ['', '123', 'call me', '+1']) expect(readPhone(wrong), wrong).toBeNull();
});

test('refuses what is not a real piece', async () => {
  const cookie = await signIn();
  const svg = `data:image/png;base64,${btoa('<svg onload="alert(1)">')}`;
  for (const wrong of [
    { name: { ar: ' ', en: '' } },
    { name: { ar: 'x'.repeat(101), en: '' } },
    { name: 'x' },
    { type: 'car' },
    { state: 'gone' },
    { kind: 'two' },
    { price: -1 },
    { price: 1.5 },
    { twoSizes: 'yes' },
    { photo: png },
    { more: 'x' },
    { more: ['https://other.test/x.png'] },
    { more: Array(6).fill('/photos/axe-lamp.webp') },
    { photo: 'https://other.test/x.png' },
    { photo: '/photos/../secret' },
    { photo: '' },
    { focus: 101 },
  ])
    expect(
      (await ask('/api/admin/products', { body: { ...lamp, ...wrong }, cookie })).status,
      JSON.stringify(wrong),
    ).toBe(400);
  expect((await ask('/api/admin/products', { body: null, cookie })).status).toBe(400);
  for (const photo of [svg, 'x', '', null, '/photos/axe-lamp.webp'])
    expect((await ask('/api/admin/pictures', { body: { photo }, cookie })).status).toBe(400);
  expect(await products()).toHaveLength(36);
});

test('refuses changes sent from another website', async () => {
  const cookie = await signIn();
  const options = { method: 'DELETE', cookie };
  expect(
    (await ask('/api/admin/products/axe-lamp', { ...options, headers: { Origin: 'https://bad.test' } })).status,
  ).toBe(403);
  expect(
    (await ask('/api/admin/login', { body: { password }, headers: { 'Content-Type': 'text/plain' } })).status,
  ).toBe(403);
});

test('sign-in: wrong password, too many tries, sign out, new password', async () => {
  const cookie = await signIn();
  expect((await ask('/api/admin/me', { cookie })).status).toBe(200);
  const answer = await ask('/api/admin/login', { body: { password } });
  expect(answer.headers.get('Set-Cookie')).toMatch(/HttpOnly.*Secure.*SameSite=Strict/);
  expect((await ask('/api/admin/logout', { body: {}, cookie })).headers.get('Set-Cookie')).toMatch(/Max-Age=0/);

  const from = (ip: string) => ({ headers: { 'CF-Connecting-IP': ip } });
  for (let i = 0; i < 5; i++)
    expect((await ask('/api/admin/login', { body: { password: 'wrong' }, ...from('1.1.1.1') })).status).toBe(401);
  expect((await ask('/api/admin/login', { body: { password }, ...from('1.1.1.1') })).status).toBe(429);
  // Someone else can still sign in
  expect((await ask('/api/admin/login', { body: { password }, ...from('2.2.2.2') })).status).toBe(200);

  // A new password signs everyone out
  env.ADMIN_PASSWORD = 'another long password';
  expect((await ask('/api/admin/me', { cookie })).status).toBe(401);
});

test('nobody finds the admin page by guessing', async () => {
  const cookie = await signIn();
  for (const path of ['/admin', '/en/admin', '/login', `/${secret}x`]) {
    const answer = await ask(path);
    expect(answer.status, path).toBe(404);
    expect(await answer.text()).not.toContain('data-admin');
  }
  // Without the address the server does not even say that there is a sign-in
  for (const address of ['', 'admin', `${secret}x`]) {
    const headers = { 'X-Admin-Address': address };
    expect((await ask('/api/admin/login', { body: { password }, headers })).status).toBe(404);
    expect((await ask('/api/admin/me', { cookie, headers })).status).toBe(404);
  }
  expect(await (await ask('/robots.txt')).text()).not.toContain(secret);
  expect(await (await ask('/')).text()).not.toContain(secret);

  // No address, or a short one: no admin page at all
  for (const missing of [undefined, '', 'admin', 'has a space here']) {
    env.ADMIN_ADDRESS = missing;
    expect((await ask('/api/admin/me', { cookie, headers: { 'X-Admin-Address': missing ?? '' } })).status).toBe(404);
  }
});

test('old names change once, but not the names that the admin wrote', async () => {
  await products();
  await proxy.env.DB.batch([
    proxy.env.DB.prepare("UPDATE products SET name_ar = 'لوح الأوراق' WHERE id = 'leaf-board'"),
    proxy.env.DB.prepare("UPDATE products SET name_ar = 'اسمي أنا' WHERE id = 'swan-board'"),
    proxy.env.DB.prepare("UPDATE products SET name_ar = 'أباجورة الفأس' WHERE id = 'axe-lamp'"),
    proxy.env.DB.prepare("DELETE FROM done WHERE what IN ('board names', 'lamp names')"),
  ]);
  env.DB = freshServer();
  const name = (list: Product[], id: string) => list.find((p) => p.id === id)?.name.ar;
  const list = await products();
  expect(name(list, 'leaf-board')).toBe('لوح تقطيع الأوراق');
  expect(name(list, 'axe-lamp')).toBe('إنارة الفأس');
  expect(name(list, 'swan-board')).toBe('اسمي أنا');
});

test('the words and prices of the shop come once, and what the admin wrote stays', async () => {
  await products();
  const { DB } = proxy.env;
  await DB.batch([
    DB.prepare("UPDATE products SET price = NULL, price_large = NULL, name_ar = 'طبلية قديمة' WHERE type = 'board'"),
    DB.prepare("UPDATE products SET name_ar = 'طبلية دائرية' WHERE id = 'round-board'"),
    DB.prepare("UPDATE products SET price = 5000, name_ar = 'هدية العيد' WHERE id = 'swan-board'"),
    DB.prepare("UPDATE products SET name_ar = 'لمبة الفأس' WHERE id = 'axe-lamp'"),
    DB.prepare(
      "UPDATE products SET name_ar = 'حامل سكاكين من جذع', name_en = 'Trunk knife block' WHERE id = 'knife-trunk'",
    ),
    DB.prepare("UPDATE categories SET name_ar = 'الطبليات' WHERE id = 'board'"),
    DB.prepare("UPDATE categories SET name_ar = 'أضواء' WHERE id = 'lamp'"),
    DB.prepare("UPDATE categories SET name_ar = 'حوامل السكاكين', text_ar = '', under = 'board' WHERE id = 'knives'"),
    DB.prepare("DELETE FROM done WHERE what = 'shop words'"),
  ]);
  env.DB = freshServer();
  const { products: list, categories } = await catalog();
  const piece = (id: string) => list.find((p) => p.id === id)!;
  expect(piece('round-board')).toMatchObject({ name: { ar: 'لوح تقطيع دائري' }, price: 2800, priceLarge: 3800 });
  expect(piece('leaf-board').name.ar).toBe('لوح تقطيع قديمة');
  expect(piece('swan-board')).toMatchObject({ name: { ar: 'هدية العيد' }, price: 5000, priceLarge: null });
  expect(piece('axe-lamp')).toMatchObject({ name: { ar: 'إنارة الفأس' }, price: null });
  expect(piece('knife-trunk').name).toEqual({ ar: 'حاملة سكاكين من جذع', en: 'Trunk knife holder' });
  const names = categories.map((c) => [c.name.ar, c.under]);
  expect(names.slice(0, 3)).toEqual([
    ['أضواء', null],
    ['ألواح التقطيع', null],
    ['حاملة سكاكين', null],
  ]);
});

test('nobody can sign in before a good password is set', async () => {
  for (const missing of [undefined, '', 'short']) {
    env.ADMIN_PASSWORD = missing;
    expect((await ask('/api/admin/login', { body: { password: missing ?? '' } })).status).toBe(503);
  }
});

test('each page has its own title, language and picture, and unknown pages say 404', async () => {
  const open = async (path: string) => {
    const answer = await ask(path);
    return { status: answer.status, html: await answer.text(), answer };
  };
  const start = await open('/');
  expect(start.status).toBe(200);
  expect(start.html).toContain('<html lang="ar" dir="rtl" data-theme="white">');
  expect(start.html).toContain('hreflang="en" href="https://shop.test/en"');
  expect(start.answer.headers.get('Content-Security-Policy')).toContain("default-src 'self'");

  const piece = await open('/en/pieces/whale-board');
  expect(piece.html).toContain('<html lang="en" dir="ltr" data-theme="white">');
  expect(piece.html).toContain('<title>Whale tail board | Jouzour Wood</title>');
  expect(piece.html).toContain('property="og:image" content="https://shop.test/photos/whale-board.webp"');

  for (const path of ['/pieces/nothing', '/nothing', '/pieces/toString'])
    expect((await open(path)).status, path).toBe(404);
  const door = await open(`/${secret}`);
  expect(door.status).toBe(200);
  expect(door.html).toContain('data-admin');
  expect(door.html).toContain('noindex');
  expect((await open(`/en/${secret}`)).html).toContain('data-admin');
  expect((await open('/sitemap.xml')).html).toContain('https://shop.test/en/pieces/whale-board');
  expect((await open('/robots.txt')).status).toBe(200);
});

test('the page opens in the theme that people chose, and white at first', async () => {
  const look = async (cookie?: string) => {
    const html = await (await ask('/', { cookie })).text();
    return /data-theme="(\w+)"/.exec(html)?.[1];
  };
  expect(await look()).toBe('white');
  expect(await look('other=1; theme=night')).toBe('night');
  expect(await look('theme=wood')).toBe('wood');
  for (const wrong of ['theme=pink', 'theme="><script>', 'mytheme=night']) expect(await look(wrong)).toBe('white');
});

test('a name with code in it stays text', async () => {
  const cookie = await signIn();
  const bad = '</script><script>alert("1")</script>';
  const made = await ask('/api/admin/products', {
    body: { ...lamp, name: { ar: bad, en: bad }, text: { ar: bad, en: bad } },
    cookie,
  });
  const { id } = (await made.json()) as Product;
  const html = await (await ask(`/pieces/${id}`)).text();
  expect(html).not.toContain('<script>alert');
  expect(html).not.toContain('</script><script>');
});

test('the page still opens when the database does not answer', async () => {
  env.DB = {
    prepare: () => {
      throw new Error('down');
    },
    batch: async () => {
      throw new Error('down');
    },
  } as unknown as Env['DB'];
  expect((await ask('/')).status).toBe(200);
  expect((await ask('/api/catalog')).status).toBe(503);
});

test('the WhatsApp message names the piece, its size and its page', () => {
  const board = starter.find((p) => p.id === 'whale-board')!;
  expect(orderMessage(board, 'en', site, 'large')).toContain('Price: $38\n');
  expect(orderMessage({ ...board, priceLarge: null }, 'en', site, 'large')).toBe(
    'Hello, I would like this piece:\nWhale tail board\nSize: Large, 45 × 26 cm\nWhat is its price?\nhttps://shop.test/en/pieces/whale-board',
  );
  const priced = { ...board, price: 3000, priceLarge: 4000 };
  expect(orderMessage(priced, 'en', site, 'small')).toContain('Price: $30\n');
  expect(orderMessage(priced, 'en', site, 'large')).toContain('Price: $40\n');
  expect(orderMessage(board, 'ar', site)).toContain('https://shop.test/pieces/whale-board');
  expect(similarMessage(board, 'en', site)).toContain('one like it:\nWhale tail board\n');
  expect(whatsapp('+961 71 109 205', 'a b')).toBe('https://wa.me/96171109205?text=a%20b');
});
