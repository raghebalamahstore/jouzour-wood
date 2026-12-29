// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readRoute } from '../shared/route';
import { Info, Product, starterInfo } from '../shared/shop';
import { starter, starterCategories } from '../shared/starter';
import { App } from '../src/App';

const open = (path: string, products: Product[] | null = starter, admin = false, info: Partial<Info> = {}) => {
  history.replaceState(null, '', path);
  return render(
    <App
      route={readRoute(location.pathname, admin)}
      first={products && { products, categories: starterCategories, info: { ...starterInfo, ...info } }}
    />,
  );
};
const whatsapp = () => {
  const link = screen.getByRole('link', { name: /Order on WhatsApp|اطلب عبر واتساب/ }) as HTMLAnchorElement;
  return new URL(link.href).searchParams.get('text');
};
const change = (id: string, more: Partial<Product>) => starter.map((p) => (p.id === id ? { ...p, ...more } : p));

let calls: { method: string; path: string; body: Record<string, unknown> }[];
let signedIn: boolean;
beforeEach(() => {
  calls = [];
  signedIn = true;
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('fetch', async (path: string, options?: RequestInit) => {
    calls.push({ method: options?.method ?? 'GET', path, body: JSON.parse((options?.body as string) ?? '{}') });
    if (path === '/api/catalog')
      return Response.json({ products: starter, categories: starterCategories, info: starterInfo });
    if (path === '/api/admin/login') signedIn = calls.at(-1)?.body.password === 'right';
    return signedIn
      ? Response.json({})
      : Response.json({ error: path.endsWith('login') ? 'password' : 'signin' }, { status: 401 });
  });
});
afterEach(cleanup);

test('home: opens with the pieces, in full rows, and without the sketch', () => {
  open('/en');
  const names = (level: number) => screen.getAllByRole('heading', { level }).map((h) => h.textContent);
  expect(names(2).slice(0, 5)).toEqual(['Lamps', 'Cutting boards', 'Knife holders', 'Clocks', 'Decor']);
  // The lamp that lights up is not on the shelf again
  expect(names(3).slice(0, 5)).toEqual([
    'Axe lamp',
    'Branch and cage lamp',
    'The two friends lamp',
    'Stone and wood lamp',
    'Whale tail board',
  ]);
  const count = (name: string) =>
    screen.getByRole('heading', { level: 2, name }).closest('section')!.querySelectorAll('li').length;
  expect(['Lamps', 'Cutting boards', 'Knife holders', 'Clocks', 'Decor'].map(count)).toEqual([4, 4, 2, 2, 4]);
  expect(screen.queryByRole('heading', { name: 'Rackets' })).toBeNull();
  expect(screen.getByRole('link', { name: 'See all 13' }).getAttribute('href')).toBe('/en/pieces?show=board');
  // The shop did not want the steps of an order
  expect(screen.queryByRole('heading', { name: 'How to order' })).toBeNull();
  cleanup();
  // A real photo brings the category to the home page
  open('/en', change('racket', { photo: '/picture/new' }));
  expect(screen.getByRole('heading', { name: 'Rackets' })).toBeTruthy();
});

test('home: a sold lamp leaves the opening, and a new photo replaces the cut-out picture', () => {
  open('/en');
  expect(screen.getByRole('link', { name: /^Trunk ring lamp/ }).getAttribute('href')).toBe('/en/pieces/ring-lamp');
  expect(document.querySelector('img[src="/cut/axe-lamp.webp"]')).toBeTruthy();
  cleanup();
  const products = change('axe-lamp', { photo: '/picture/new' }).map((p) =>
    p.id === 'ring-lamp' ? { ...p, state: 'sold' as const } : p,
  );
  open('/en', products);
  expect(screen.queryByRole('link', { name: /^Trunk ring lamp/ })).toBeNull();
  expect(document.querySelector('img[src="/cut/axe-lamp.webp"]')).toBeNull();
  expect(document.querySelector('img[src="/picture/new"]')).toBeTruthy();
});

test('home: the switch turns the light on and off', () => {
  open('/en');
  fireEvent.click(screen.getByRole('button', { name: 'Turn the light on' }));
  fireEvent.click(screen.getByRole('button', { name: 'Turn the light off' }));
  expect(screen.getByRole('button', { name: 'Turn the light on' })).toBeTruthy();
});

test('a board is ordered in the size that people choose, with its own price', () => {
  open('/en/pieces/whale-board', change('whale-board', { price: 3000, priceLarge: 4050 }));
  expect(whatsapp()).toContain('Size: Small, 39 × 22 cm');
  expect(screen.getAllByText('$30')).toHaveLength(2);
  fireEvent.click(screen.getByRole('radio', { name: /Large/ }));
  expect(whatsapp()).toContain('Size: Large, 45 × 26 cm');
  expect(screen.getAllByText('$40.50')).toHaveLength(2);
});

test('a lamp is one of a kind and has no size', () => {
  open('/pieces/axe-lamp');
  expect(screen.getByText('قطعة وحيدة')).toBeTruthy();
  expect(screen.queryByRole('radio')).toBeNull();
  expect(whatsapp()).toContain('إنارة الفأس');
  expect(whatsapp()).not.toContain('المقاس');
});

test('a sold or unavailable piece cannot be ordered', () => {
  for (const state of ['sold', 'unavailable'] as const) {
    open('/en/pieces/axe-lamp', change('axe-lamp', { state }));
    expect(screen.queryByRole('link', { name: 'Order on WhatsApp' })).toBeNull();
    expect(screen.getByText(state === 'sold' ? 'This piece is sold.' : /not available/)).toBeTruthy();
    cleanup();
  }
});

test('every piece in the list has a price line and an order button, but not when it is sold', () => {
  open(
    '/en/pieces',
    change('axe-lamp', { state: 'sold' }).map((p) => (p.id === 'couple' ? { ...p, price: 2000 } : p)),
  );
  const row = (name: string) => within(screen.getByRole('heading', { name }).closest('li')!);
  expect(row('The hug').getByText('$20')).toBeTruthy();
  expect(row('The hug').getByRole('link', { name: 'Order: The hug' }).getAttribute('href')).toContain('wa.me');
  expect(row('Wooden racket').getByText('Ask for the price')).toBeTruthy();
  expect(row('Axe lamp').queryByRole('link', { name: /Order/ })).toBeNull();
  expect(screen.getAllByRole('link', { name: /^Order: / })).toHaveLength(22);
});

test('the order button of a board asks for the size and shows both prices', () => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  open('/en/pieces');
  fireEvent.click(screen.getByRole('button', { name: 'Order: Leaf board' }));
  const box = within(screen.getByRole('dialog'));
  const message = (name: RegExp) =>
    new URL((box.getByRole('link', { name }) as HTMLAnchorElement).href).searchParams.get('text');
  expect(message(/Small, 39 × 22 cm.*\$28/)).toContain('Leaf board\nSize: Small, 39 × 22 cm\nPrice: $28\n');
  expect(message(/Large, 45 × 26 cm.*\$38/)).toContain('Leaf board\nSize: Large, 45 × 26 cm\nPrice: $38\n');
  fireEvent.click(box.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('the list shows one section, or says that it is empty', () => {
  open('/en/pieces?show=board');
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Cutting boards');
  expect(screen.queryByText('Axe lamp')).toBeNull();
  cleanup();
  open('/en/pieces?show=racket', []);
  expect(screen.getByText(/no pieces here/)).toBeTruthy();
});

test('unknown pages, and a list that comes later', async () => {
  open('/en/pieces/nothing');
  expect(screen.getByText('This page does not exist')).toBeTruthy();
  cleanup();
  open('/en/pieces', null);
  await waitFor(() => expect(screen.getByText('Axe lamp')).toBeTruthy());
});

test('admin: sign in, mark as sold, ask before deleting', async () => {
  signedIn = false;
  open('/en/workshop-7k2m9q', starter, true);
  const type = async (password: string) => {
    fireEvent.change(await screen.findByLabelText('Password'), { target: { value: password } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  };
  await type('wrong');
  expect(await screen.findByText('This password is not correct.')).toBeTruthy();
  await type('right');

  const row = (await screen.findByText('Axe lamp')).closest('li')!;
  const button = (name: string) => [...row.querySelectorAll('button')].find((b) => b.textContent === name)!;
  fireEvent.click(button('Sold'));
  await screen.findByText('Saved');
  expect(calls).toContainEqual({ method: 'PUT', path: '/api/admin/products/axe-lamp/state', body: { state: 'sold' } });

  fireEvent.click(button('Delete'));
  expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
  fireEvent.click(button('Yes, delete it'));
  await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path.endsWith('axe-lamp'))).toBe(true));
});

test('admin: a new piece needs a photo, and prices can have Arabic digits', async () => {
  open('/en/workshop-7k2m9q', starter, true);
  fireEvent.click(await screen.findByRole('button', { name: 'Add a piece' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save piece' }));
  expect(screen.getByRole('alert').textContent).toMatch(/Choose a photo/);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  const row = (await screen.findByText('Whale tail board')).closest('li')!;
  fireEvent.click([...row.querySelectorAll('button')].find((b) => b.textContent === 'Edit')!);
  const small = screen.getByLabelText(/Price of the small one/);
  fireEvent.change(small, { target: { value: 'ten' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save piece' }));
  expect(screen.getByRole('alert').textContent).toMatch(/price in numbers/);
  fireEvent.change(small, { target: { value: '٤٥٫٥' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save piece' }));
  await waitFor(() =>
    expect(calls.find((c) => c.method === 'PUT')?.body).toMatchObject({
      price: 4550,
      priceLarge: 3800,
      twoSizes: true,
    }),
  );
});

test('customers do not see an empty category', () => {
  open(
    '/en/pieces',
    starter.filter((p) => p.type !== 'racket'),
  );
  expect(screen.getByRole('link', { name: 'Clocks' })).toBeTruthy();
  expect(screen.queryByText('Rackets')).toBeNull();
});

test('admin: rename, add, move and delete categories', async () => {
  open('/en/workshop-7k2m9q', starter, true);
  fireEvent.click(await screen.findByRole('button', { name: 'Categories' }));
  const last = () => calls.filter((c) => c.method !== 'GET').at(-1);
  const row = (name: string) => within(screen.getByRole('heading', { name }).closest('li')!);

  fireEvent.click(row('Clocks').getByRole('button', { name: 'Edit' }));
  fireEvent.change(screen.getByLabelText(/Name in English/), { target: { value: 'Wall clocks' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save category' }));
  await screen.findByText('Saved');
  expect(last()).toMatchObject({
    method: 'PUT',
    path: '/api/admin/categories/clock',
    body: { name: { en: 'Wall clocks' }, under: null },
  });

  fireEvent.click(screen.getByRole('button', { name: 'Add a category' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save category' }));
  expect(screen.getByRole('alert').textContent).toBe('Write the name.');
  fireEvent.change(screen.getByLabelText(/Name in Arabic/), { target: { value: 'كراسي' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Below Lamps' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save category' }));
  await screen.findByText('Saved');
  expect(last()).toMatchObject({
    method: 'POST',
    path: '/api/admin/categories',
    body: { name: { ar: 'كراسي' }, under: 'lamp' },
  });

  // The first cannot go higher
  fireEvent.click(screen.getByRole('button', { name: 'Move Lamps up' }));
  expect(last()?.method).toBe('POST');
  fireEvent.click(screen.getByRole('button', { name: 'Move Cutting boards down' }));
  await waitFor(() => expect(last()?.body.ids).toEqual(['lamp', 'knives', 'board', 'clock', 'decor', 'racket']));

  fireEvent.click(row('Decor').getByRole('button', { name: 'Delete' }));
  fireEvent.click(screen.getByRole('button', { name: 'Yes, delete it' }));
  await waitFor(() => expect(last()).toMatchObject({ method: 'DELETE', path: '/api/admin/categories/decor' }));
});

test('the theme button changes the whole page and remembers it', () => {
  open('/en');
  expect(screen.queryByRole('button', { name: 'Night' })).toBeNull();
  const button = screen.getByRole('button', { name: 'Theme' });
  fireEvent.click(button);
  expect(screen.getByRole('button', { name: 'White' }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(screen.getByRole('button', { name: 'Night' }));
  expect(document.documentElement.dataset.theme).toBe('night');
  expect(document.cookie).toContain('theme=night');
  expect(screen.getByRole('button', { name: 'Night' }).getAttribute('aria-pressed')).toBe('true');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('button', { name: 'Night' })).toBeNull();
  expect(document.activeElement).toBe(button);
});

test('a piece with more photos shows the one that people press', () => {
  open('/en/pieces/axe-lamp', change('axe-lamp', { more: ['/picture/back', '/picture/side'] }));
  const big = () => screen.getByAltText('Axe lamp').getAttribute('src');
  expect(big()).toBe('/photos/axe-lamp.webp');
  fireEvent.click(screen.getByRole('button', { name: 'Photo 3 of 3' }));
  expect(big()).toBe('/picture/side');
  cleanup();
  open('/en/pieces/axe-lamp');
  expect(screen.queryByRole('button', { name: /^Photo/ })).toBeNull();
});

test('a sold piece can be asked for again, if the shop wants that', () => {
  const sold = change('axe-lamp', { state: 'sold' });
  open('/en/pieces/axe-lamp', sold);
  const link = screen.getByRole('link', { name: 'I want one like it' }) as HTMLAnchorElement;
  expect(new URL(link.href).searchParams.get('text')).toContain('I would like one like it:\nAxe lamp');
  cleanup();
  open('/en/pieces', sold);
  expect(screen.getByRole('link', { name: 'I want one like it: Axe lamp' })).toBeTruthy();
  cleanup();
  open('/en/pieces/axe-lamp', sold, false, { similar: false });
  expect(screen.queryByRole('link', { name: 'I want one like it' })).toBeNull();
  cleanup();
  open('/en/pieces/axe-lamp', change('axe-lamp', { state: 'unavailable' }));
  expect(screen.queryByRole('link', { name: 'I want one like it' })).toBeNull();
});

test('the shop info is used everywhere', () => {
  open('/en', starter, false, {
    phone: '+961 3 123 456',
    instagram: '',
    headline: { ar: 'عنوان', en: 'New headline' },
    hours: { ar: '', en: 'Every day, 9 to 5' },
    notice: { ar: '', en: 'Closed this week' },
  });
  expect(screen.getByRole('heading', { level: 2, name: 'New headline' })).toBeTruthy();
  expect(screen.getByText('Closed this week')).toBeTruthy();
  expect(screen.getByText('Every day, 9 to 5')).toBeTruthy();
  expect(document.querySelector('a[href*="instagram"]')).toBeNull();
  const orders = [...document.querySelectorAll<HTMLAnchorElement>('a[href*="wa.me"]')];
  // Four lamps, two knife holders, two clocks, four decor pieces and one at the bottom
  expect(orders).toHaveLength(13);
  expect(orders.every((a) => a.href.startsWith('https://wa.me/9613123456?'))).toBe(true);
});

test('admin: change the shop info, and choose which photo is first', async () => {
  open('/en/workshop-7k2m9q', change('axe-lamp', { more: ['/picture/back'] }), true);
  fireEvent.click(await screen.findByRole('button', { name: 'Shop info' }));
  fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: '71 000 000' } });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Save info' }));
  await screen.findByText('Saved');
  const last = () => calls.filter((c) => c.method !== 'GET').at(-1);
  expect(last()).toMatchObject({
    method: 'PUT',
    path: '/api/admin/info',
    body: { phone: '71 000 000', similar: false },
  });
});

test('admin: another first photo', async () => {
  open('/en/workshop-7k2m9q', change('axe-lamp', { more: ['/picture/back', '/picture/side'] }), true);
  const row = (await screen.findByText('Axe lamp')).closest('li')!;
  fireEvent.click(within(row).getByRole('button', { name: 'Edit' }));
  fireEvent.click(screen.getAllByRole('button', { name: 'Make first' })[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Remove: Photo 3 of 3' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save piece' }));
  await waitFor(() =>
    expect(calls.find((c) => c.method === 'PUT')?.body).toMatchObject({
      photo: '/picture/back',
      more: ['/photos/axe-lamp.webp'],
    }),
  );
});

test('every piece has a button back to its category', () => {
  const back = () => screen.getByRole('link', { name: /^(Back to|رجوع إلى)/ });
  open('/en/pieces/axe-lamp', change('axe-lamp', { state: 'sold' }));
  expect(back().textContent).toBe('Back to Lamps');
  expect(back().getAttribute('href')).toBe('/en/pieces?show=lamp');
  cleanup();
  open('/pieces/whale-board');
  expect(back().textContent).toBe('رجوع إلى ألواح التقطيع');
  expect(back().getAttribute('href')).toBe('/pieces?show=board');
});
