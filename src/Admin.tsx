import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  Catalog,
  Category,
  hasSizes,
  inLanguage,
  isLamp,
  latinDigits,
  mostPhotos,
  Product,
  sections,
  states,
} from '../shared/shop';
import { usePage } from './page';
import { priceText } from './Card';
import { ShopInfo } from './ShopInfo';
import { Ask, Categories, Choices, Problem } from './Categories';
import { shrink } from './shrink';

// Returns what the server sent, or the name of the problem
type Answer = { problem: string } | { problem: null; data: unknown };
async function call(method: string, path: string, body: unknown = {}): Promise<Answer> {
  try {
    const answer = await fetch(`/api/admin/${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Address': location.pathname.split('/').filter(Boolean).pop() ?? '',
      },
      body: method === 'GET' ? undefined : JSON.stringify(body),
    });
    const data = await answer.json();
    return answer.ok ? { problem: null, data } : { problem: (data as { error?: string }).error ?? 'other' };
  } catch {
    return { problem: 'other' };
  }
}
const send = async (method: string, path: string, body?: unknown) => (await call(method, path, body)).problem;

type Props = Catalog & { reload: () => Promise<void> };

export default function Admin({ products, categories, info, reload }: Props) {
  const { language, t } = usePage();
  const [inside, setInside] = useState<boolean | null>(null);
  const [open, setOpen] = useState<Product | 'new' | 'categories' | 'info' | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    void send('GET', 'me').then((problem) => setInside(!problem));
  }, []);

  const categoryName = (id: string) => {
    const category = categories.find((c) => c.id === id);
    return category && inLanguage(category.name, language);
  };
  const explain = (problem: string) => t.admin.errors[problem] ?? t.admin.errors.other;
  async function act(method: string, path: string, body?: unknown) {
    setNote('');
    const problem = await send(method, path, body);
    if (problem === 'signin') setInside(false);
    setError(problem ? explain(problem) : '');
    if (!problem) {
      await reload();
      setNote(t.admin.saved);
    }
    return problem;
  }

  // New photos go first, one by one, and then the piece with their addresses
  async function savePiece(id: string | null, { photos, ...piece }: PieceForm) {
    const addresses: string[] = [];
    for (const photo of photos) {
      if (!photo.startsWith('data:')) {
        addresses.push(photo);
        continue;
      }
      const answer = await call('POST', 'pictures', { photo });
      if (answer.problem !== null) {
        if (answer.problem === 'signin') {
          setInside(false);
          setError(explain('signin'));
        }
        return answer.problem;
      }
      addresses.push((answer.data as { photo: string }).photo);
    }
    const [photo, ...more] = addresses;
    return act(id ? 'PUT' : 'POST', id ? `products/${id}` : 'products', { ...piece, photo, more });
  }

  if (inside === null) return <p className="wrap py-24 text-quiet">{t.loading}</p>;
  if (!inside)
    return (
      <SignIn
        note={error}
        explain={explain}
        onIn={() => {
          setError('');
          setInside(true);
        }}
      />
    );
  const close = () => {
    setOpen(null);
    setError('');
    setNote('');
  };
  if (open === 'info')
    return (
      <ShopInfo
        info={info}
        explain={explain}
        onSave={(body) => act('PUT', 'info', body)}
        onClose={() => setOpen(null)}
      />
    );
  if (open === 'categories')
    return (
      <Categories
        products={products}
        categories={categories}
        act={act}
        explain={explain}
        note={note}
        error={error}
        onClose={close}
      />
    );
  if (open)
    return (
      <Editor
        categories={categories}
        product={open === 'new' ? null : open}
        explain={explain}
        onSave={(piece) => savePiece(open === 'new' ? null : open.id, piece)}
        onClose={() => {
          setOpen(null);
          setError('');
        }}
      />
    );

  return (
    <div className="wrap pt-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">{t.admin.title}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="button" onClick={() => setOpen('new')}>
            {t.admin.add}
          </button>
          <button
            type="button"
            className="button second"
            onClick={() => {
              close();
              setOpen('categories');
            }}
          >
            {t.admin.categories}
          </button>
          <button
            type="button"
            className="button second"
            onClick={() => {
              close();
              setOpen('info');
            }}
          >
            {t.admin.info}
          </button>
          <button type="button" className="link" onClick={() => send('POST', 'logout').then(() => setInside(false))}>
            {t.admin.signOut}
          </button>
        </div>
      </div>
      <p className="mt-3 min-h-7 font-semibold text-main" role="status">
        {note}
      </p>
      <Problem>{error}</Problem>
      {!products.length && <p className="py-10">{t.empty}</p>}
      <ul className="divide-y divide-line border-y border-line">
        {products.map((product) => {
          const name = inLanguage(product.name, language);
          return (
            <li
              key={product.id}
              className="grid grid-cols-[4.5rem_1fr] items-center gap-x-4 gap-y-3 py-4 md:grid-cols-[4.5rem_1fr_auto_auto]"
            >
              <img src={product.photo} alt="" loading="lazy" className="aspect-3/4 w-full rounded object-cover" />
              <div className="min-w-0">
                <h2 className="text-xl wrap-break-word">{name}</h2>
                <p className="text-sm text-quiet">
                  {categoryName(product.type)}{' '}
                  <bdi dir="ltr" className="ms-2">
                    {priceText(product)}
                  </bdi>
                </p>
              </div>
              <div role="group" aria-label={`${t.admin.state}: ${name}`} className="flex gap-1.5 max-md:col-span-2">
                {states.map((state) => (
                  <button
                    key={state}
                    type="button"
                    className="choice px-3! text-sm max-md:flex-1"
                    aria-pressed={product.state === state}
                    onClick={() => product.state !== state && act('PUT', `products/${product.id}/state`, { state })}
                  >
                    {t.states[state]}
                  </button>
                ))}
              </div>
              <div className="flex justify-end gap-5 max-md:col-span-2">
                <button type="button" className="link" onClick={() => setOpen(product)}>
                  {t.admin.edit}
                </button>
                <button type="button" className="link text-quiet!" onClick={() => setAsking(product.id)}>
                  {t.admin.remove}
                </button>
              </div>
              {asking === product.id && (
                <Ask
                  text={t.admin.removeAsk(name)}
                  onYes={() => act('DELETE', `products/${product.id}`).then(() => setAsking(null))}
                  onNo={() => setAsking(null)}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SignIn({ note, explain, onIn }: { note: string; explain: (problem: string) => string; onIn: () => void }) {
  const { t } = usePage();
  const [error, setError] = useState(note);
  const [seen, setSeen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const problem = await send('POST', 'login', { password: new FormData(event.currentTarget).get('password') });
    setBusy(false);
    if (problem) setError(explain(problem));
    else onIn();
  }
  return (
    <form onSubmit={submit} className="wrap grid max-w-md! gap-4 pt-12">
      <h1 className="text-4xl">{t.admin.title}</h1>
      <label className="grid gap-1.5 font-medium">
        {t.admin.password}
        <input
          className="field"
          name="password"
          type={seen ? 'text' : 'password'}
          autoComplete="current-password"
          autoCapitalize="none"
          spellCheck={false}
          dir="ltr"
          required
        />
      </label>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 accent-main" checked={seen} onChange={() => setSeen(!seen)} />
        {t.admin.showPassword}
      </label>
      <Problem>{error}</Problem>
      <button className="button" aria-busy={busy}>
        {t.admin.signIn}
      </button>
    </form>
  );
}

const arabicDigits = (text: string) => latinDigits(text).replace(/[٫,]/g, '.').replace(/[$\s]/g, '');
// null: empty. undefined: not a price
function cents(text: string): number | null | undefined {
  const clean = arabicDigits(text);
  if (!clean) return null;
  return /^\d{1,6}(\.\d{1,2})?$/.test(clean) && Number(clean) > 0 ? Math.round(Number(clean) * 100) : undefined;
}
const dollars = (price: number | null) => (price === null ? '' : String(price / 100));

type PieceForm = Omit<Product, 'id' | 'photo' | 'more'> & { photos: string[] };
type EditorProps = {
  categories: Category[];
  product: Product | null;
  explain: (problem: string) => string;
  onSave: (piece: PieceForm) => Promise<string | null>;
  onClose: () => void;
};
function Editor({ categories, product, explain, onSave, onClose }: EditorProps) {
  const { language, t } = usePage();
  const order = sections(categories).flatMap((s) => [s.category, ...s.below]);
  const type = product?.type ?? order[0]?.id ?? '';
  const [form, setForm] = useState({
    nameAr: product?.name.ar ?? '',
    nameEn: product?.name.en ?? '',
    textAr: product?.text.ar ?? '',
    textEn: product?.text.en ?? '',
    type,
    state: product?.state ?? states[0],
    // Lamps are made once
    kind: product ? product.kind : ((isLamp(type) ? 'one' : null) as Product['kind']),
    twoSizes: product?.twoSizes ?? hasSizes(type),
    price: dollars(product?.price ?? null),
    priceLarge: dollars(product?.priceLarge ?? null),
    photos: product ? [product.photo, ...product.more] : [],
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    scrollTo(0, 0);
    title.current?.focus();
  }, []);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((before) => ({ ...before, [key]: value }));
    setError('');
  };
  async function addPhotos(files: FileList | null) {
    if (!files) return;
    const room = [...files].slice(0, mostPhotos - form.photos.length);
    try {
      const small: string[] = [];
      for (const file of room) small.push(await shrink(file));
      setForm((before) => ({ ...before, photos: [...new Set([...before.photos, ...small])].slice(0, mostPhotos) }));
      setError('');
    } catch {
      setError(explain('photo'));
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const price = cents(form.price);
    const priceLarge = form.twoSizes ? cents(form.priceLarge) : null;
    if (!form.photos.length) return setError(explain('photo'));
    if (!form.nameAr.trim() && !form.nameEn.trim()) return setError(explain('name'));
    if (!form.type) return setError(explain('category'));
    if (price === undefined || priceLarge === undefined) return setError(explain('price'));
    setBusy(true);
    const problem = await onSave({
      name: { ar: form.nameAr, en: form.nameEn },
      text: { ar: form.textAr, en: form.textEn },
      type: form.type,
      state: form.state,
      kind: form.kind,
      twoSizes: form.twoSizes,
      price,
      priceLarge,
      photos: form.photos,
      // A new photo is shown from its middle
      focus: product && form.photos[0] === product.photo ? product.focus : 50,
    });
    setBusy(false);
    if (problem) setError(explain(problem));
    else onClose();
  }

  const text = (key: 'nameAr' | 'nameEn' | 'price' | 'priceLarge', label: string, more = {}) => (
    <label className="grid gap-1.5 font-medium">
      {label}
      <input className="field font-normal" value={form[key]} onChange={(e) => set(key, e.target.value)} {...more} />
    </label>
  );
  const long = (key: 'textAr' | 'textEn', label: string, dir: string) => (
    <label className="grid gap-1.5 font-medium">
      {label}
      <textarea
        className="field min-h-24 font-normal"
        maxLength={600}
        dir={dir}
        value={form[key]}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  );
  return (
    <form onSubmit={submit} className="wrap grid max-w-xl! gap-6 pt-6">
      <h1 ref={title} tabIndex={-1} className="text-4xl outline-none">
        {product ? t.admin.edit : t.admin.newTitle}
      </h1>
      <fieldset className="grid gap-3">
        <legend className="mb-1.5 font-medium">{t.admin.photo}</legend>
        {form.photos.length > 0 && (
          <ul className="grid grid-cols-3 gap-3">
            {form.photos.map((photo, i) => (
              <li key={photo} className="grid content-start justify-items-start gap-1">
                <span className="photo aspect-3/4 w-full">
                  <img src={photo} alt={t.photoOf(i + 1, form.photos.length)} />
                </span>
                {i === 0 ? (
                  <p className="flex min-h-11 items-center text-sm font-semibold">{t.admin.firstPhoto}</p>
                ) : (
                  <button
                    type="button"
                    className="link text-sm"
                    onClick={() => set('photos', [photo, ...form.photos.filter((p) => p !== photo)])}
                  >
                    {t.admin.makeFirst}
                  </button>
                )}
                <button
                  type="button"
                  className="link text-sm text-quiet!"
                  aria-label={`${t.admin.removePhoto}: ${t.photoOf(i + 1, form.photos.length)}`}
                  onClick={() =>
                    set(
                      'photos',
                      form.photos.filter((p) => p !== photo),
                    )
                  }
                >
                  {t.admin.removePhoto}
                </button>
              </li>
            ))}
          </ul>
        )}
        {form.photos.length < mostPhotos && (
          <label className="button second cursor-pointer justify-self-start has-focus-visible:outline-3">
            {t.admin.addPhotos}
            <input
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                void addPhotos(e.target.files);
                // The same photo can be chosen again
                e.target.value = '';
              }}
            />
          </label>
        )}
        <p className="text-sm text-quiet">{t.admin.photoHint(mostPhotos)}</p>
      </fieldset>
      {text('nameAr', t.admin.nameAr, { dir: 'rtl', maxLength: 100 })}
      {text('nameEn', t.admin.nameEn, { dir: 'ltr', maxLength: 100 })}
      <Choices
        label={t.admin.type}
        options={order.map((c) => [c.id, inLanguage(c.name, language)])}
        value={form.type}
        onPick={(type) =>
          setForm((before) => ({ ...before, type, kind: isLamp(type) ? 'one' : null, twoSizes: hasSizes(type) }))
        }
      />
      <Choices
        label={t.admin.state}
        options={states.map((key) => [key, t.states[key]])}
        value={form.state}
        onPick={(state) => set('state', state)}
      />
      <Choices
        label={t.admin.kind}
        options={Object.entries(t.admin.kinds) as [keyof typeof t.admin.kinds, string][]}
        value={form.kind ?? 'unknown'}
        onPick={(kind) => set('kind', kind === 'unknown' ? null : kind)}
      />
      {/* Only boards have sizes */}
      {hasSizes(form.type) && (
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            className="size-5 accent-main"
            checked={form.twoSizes}
            onChange={() => set('twoSizes', !form.twoSizes)}
          />
          {t.admin.twoSizes}
        </label>
      )}
      <div className="grid gap-3">
        {text('price', form.twoSizes ? t.admin.priceSmall : t.admin.price, { inputMode: 'decimal', dir: 'ltr' })}
        {form.twoSizes && text('priceLarge', t.admin.priceLarge, { inputMode: 'decimal', dir: 'ltr' })}
        <p className="text-sm text-quiet">{t.admin.priceHint}</p>
      </div>
      {long('textAr', t.admin.textAr, 'rtl')}
      {long('textEn', t.admin.textEn, 'ltr')}
      <Problem>{error}</Problem>
      <div className="flex gap-3">
        <button className="button" aria-busy={busy}>
          {busy ? t.admin.saving : t.admin.save}
        </button>
        <button type="button" className="button second" onClick={onClose}>
          {t.admin.cancel}
        </button>
      </div>
    </form>
  );
}
