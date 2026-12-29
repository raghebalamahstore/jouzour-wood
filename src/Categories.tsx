import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { Catalog, Category, inLanguage, sections } from '../shared/shop';
import { usePage } from './page';

export function Problem({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="mb-4 font-semibold text-danger">
      {children}
    </p>
  ) : null;
}

export function Ask({ text, onYes, onNo }: { text: string; onYes: () => void; onNo: () => void }) {
  const { t } = usePage();
  return (
    <div
      role="alertdialog"
      aria-label={t.admin.remove}
      className="col-span-full flex flex-wrap items-center gap-3 rounded bg-tint p-4"
    >
      <p className="me-auto">{text}</p>
      <button type="button" className="button border-danger! bg-danger!" onClick={onYes}>
        {t.admin.removeYes}
      </button>
      <button type="button" autoFocus className="button second" onClick={onNo}>
        {t.admin.cancel}
      </button>
    </div>
  );
}

type ChoicesProps<T> = { label: string; options: [T, string][]; value: T; onPick: (value: T) => void };
export function Choices<T extends string>({ label, options, value, onPick }: ChoicesProps<T>) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([key, name]) => (
          <label key={key} className="choice cursor-pointer">
            <input type="radio" className="sr-only" name={label} checked={value === key} onChange={() => onPick(key)} />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type Act = (method: string, path: string, body?: unknown) => Promise<string | null>;
type Props = Omit<Catalog, 'info'> & {
  act: Act;
  explain: (problem: string) => string;
  note: string;
  error: string;
  onClose: () => void;
};

export function Categories({ products, categories, act, explain, note, error, onClose }: Props) {
  const { language, t } = usePage();
  const [open, setOpen] = useState<Category | 'new' | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const every = sections(categories);

  if (open)
    return (
      <Editor
        category={open === 'new' ? null : open}
        categories={categories}
        explain={explain}
        onSave={(body) =>
          open === 'new' ? act('POST', 'categories', body) : act('PUT', `categories/${open.id}`, body)
        }
        onClose={() => setOpen(null)}
      />
    );

  // Changes places with its neighbour
  const move = (group: Category[], from: number, to: number) => {
    const next = [...group];
    [next[from], next[to]] = [next[to], next[from]];
    const changed = every.flatMap((s) => [s.category, ...s.below]).map((c) => c.id);
    const places = group.map((c) => changed.indexOf(c.id));
    next.forEach((c, i) => (changed[places[i]] = c.id));
    void act('PUT', 'categories', { ids: changed });
  };
  const row = (category: Category, group: Category[], i: number, inside: boolean) => {
    const name = inLanguage(category.name, language);
    return (
      <li
        key={category.id}
        className={`flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line py-3 ${inside ? 'ps-4' : ''}`}
      >
        <div className="min-w-0 flex-1">
          <h2 className={`wrap-break-word ${inside ? 'text-lg' : 'text-xl'}`}>{name}</h2>
          <p className="text-sm text-quiet">{t.admin.count(products.filter((p) => p.type === category.id).length)}</p>
        </div>
        <div className="flex gap-1.5">
          {(
            [
              [i - 1, t.admin.up(name), 'M5 12 10 7l5 5'],
              [i + 1, t.admin.down(name), 'm5 8 5 5 5-5'],
            ] as const
          ).map(([to, label, d]) => (
            <button
              key={d}
              type="button"
              className="choice px-2.5! aria-disabled:opacity-35"
              aria-label={label}
              aria-disabled={!group[to]}
              onClick={() => group[to] && move(group, i, to)}
            >
              <svg viewBox="0 0 20 20" className="size-5 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
                <path d={d} />
              </svg>
            </button>
          ))}
        </div>
        <button type="button" className="link" onClick={() => setOpen(category)}>
          {t.admin.edit}
        </button>
        <button type="button" className="link text-quiet!" onClick={() => setAsking(category.id)}>
          {t.admin.remove}
        </button>
        {asking === category.id && (
          <div className="w-full">
            <Ask
              text={t.admin.removeCategoryAsk(name)}
              onYes={() => act('DELETE', `categories/${category.id}`).then(() => setAsking(null))}
              onNo={() => setAsking(null)}
            />
          </div>
        )}
      </li>
    );
  };

  const tops = every.map((s) => s.category);
  return (
    <div className="wrap max-w-3xl! pt-6">
      <button type="button" className="link" onClick={onClose}>
        {t.admin.backToPieces}
      </button>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">{t.admin.categories}</h1>
        <button type="button" className="button" onClick={() => setOpen('new')}>
          {t.admin.addCategory}
        </button>
      </div>
      <p className="mt-3 text-quiet">{t.admin.categoriesHint}</p>
      <p className="mt-3 min-h-7 font-semibold text-main" role="status">
        {note}
      </p>
      <Problem>{error}</Problem>
      <ul className="border-t border-line">
        {every.flatMap(({ category, below }, i) => [
          row(category, tops, i, false),
          ...below.map((c, k) => row(c, below, k, true)),
        ])}
      </ul>
    </div>
  );
}

type EditorProps = {
  category: Category | null;
  categories: Category[];
  explain: (problem: string) => string;
  onSave: (body: unknown) => Promise<string | null>;
  onClose: () => void;
};
function Editor({ category, categories, explain, onSave, onClose }: EditorProps) {
  const { language, t } = usePage();
  const [form, setForm] = useState({
    nameAr: category?.name.ar ?? '',
    nameEn: category?.name.en ?? '',
    textAr: category?.text.ar ?? '',
    textEn: category?.text.en ?? '',
    under: category?.under ?? '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    scrollTo(0, 0);
    title.current?.focus();
  }, []);
  // One that has others below it stays its own section
  const holds = category && categories.some((c) => c.under === category.id);
  const above = holds ? [] : categories.filter((c) => !c.under && c.id !== category?.id);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!form.nameAr.trim() && !form.nameEn.trim()) return setError(explain('name'));
    setBusy(true);
    const problem = await onSave({
      name: { ar: form.nameAr, en: form.nameEn },
      text: { ar: form.textAr, en: form.textEn },
      under: form.under || null,
    });
    setBusy(false);
    if (problem) setError(explain(problem));
    else onClose();
  }
  const text = (key: 'nameAr' | 'nameEn' | 'textAr' | 'textEn', dir: string, maxLength: number) => (
    <label className="grid gap-1.5 font-medium">
      {t.admin[key]}
      <input
        className="field font-normal"
        dir={dir}
        maxLength={maxLength}
        value={form[key]}
        onChange={(e) => {
          setForm({ ...form, [key]: e.target.value });
          setError('');
        }}
      />
    </label>
  );

  return (
    <form onSubmit={submit} className="wrap grid max-w-xl! gap-6 pt-6">
      <h1 ref={title} tabIndex={-1} className="text-4xl outline-none">
        {category ? t.admin.editCategory : t.admin.newCategory}
      </h1>
      {text('nameAr', 'rtl', 60)}
      {text('nameEn', 'ltr', 60)}
      {text('textAr', 'rtl', 200)}
      {text('textEn', 'ltr', 200)}
      {above.length > 0 && (
        <Choices
          label={t.admin.under}
          options={[
            ['', t.admin.alone],
            ...above.map((c): [string, string] => [c.id, t.admin.below(inLanguage(c.name, language))]),
          ]}
          value={form.under}
          onPick={(under) => setForm({ ...form, under })}
        />
      )}
      <Problem>{error}</Problem>
      <div className="flex gap-3">
        <button className="button" aria-busy={busy}>
          {busy ? t.admin.saving : t.admin.saveCategory}
        </button>
        <button type="button" className="button second" onClick={onClose}>
          {t.admin.cancel}
        </button>
      </div>
    </form>
  );
}
