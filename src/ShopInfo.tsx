import { FormEvent, useEffect, useRef, useState } from 'react';
import { Info } from '../shared/shop';
import { Problem } from './Categories';
import { usePage } from './page';

type Props = {
  info: Info;
  explain: (problem: string) => string;
  onSave: (body: Info) => Promise<string | null>;
  onClose: () => void;
};

export function ShopInfo({ info, explain, onSave, onClose }: Props) {
  const { t } = usePage();
  const [form, setForm] = useState(info);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    scrollTo(0, 0);
    title.current?.focus();
  }, []);
  const set = (change: Partial<Info>) => {
    setForm((before) => ({ ...before, ...change }));
    setError('');
  };
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const problem = await onSave(form);
    setBusy(false);
    if (problem) setError(explain(problem));
    else onClose();
  }

  const both = (key: 'headline' | 'lead' | 'hours' | 'notice', longest: number) =>
    (['ar', 'en'] as const).map((language) => (
      <label key={language} className="grid gap-1.5 font-medium">
        {t.admin[`${key}${language === 'ar' ? 'Ar' : 'En'}`]}
        <textarea
          rows={key === 'lead' ? 3 : 2}
          className="field font-normal"
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          maxLength={longest}
          value={form[key][language]}
          onChange={(e) => set({ [key]: { ...form[key], [language]: e.target.value } })}
        />
      </label>
    ));

  return (
    <form onSubmit={submit} className="wrap grid max-w-xl! gap-6 pt-6">
      <h1 ref={title} tabIndex={-1} className="text-4xl outline-none">
        {t.admin.info}
      </h1>
      <div className="grid gap-1.5">
        <label className="grid gap-1.5 font-medium">
          {t.admin.phone}
          <input
            className="field font-normal"
            type="tel"
            dir="ltr"
            maxLength={30}
            aria-describedby="phone-hint"
            value={form.phone}
            onChange={(e) => set({ phone: e.target.value })}
          />
        </label>
        <p id="phone-hint" className="text-sm text-quiet">
          {t.admin.phoneHint}
        </p>
      </div>
      <label className="grid gap-1.5 font-medium">
        {t.admin.instagram}
        <input
          className="field font-normal"
          dir="ltr"
          maxLength={100}
          autoCapitalize="none"
          spellCheck={false}
          value={form.instagram}
          onChange={(e) => set({ instagram: e.target.value })}
        />
      </label>
      {both('notice', 160)}
      <p className="-mt-4 text-sm text-quiet">{t.admin.noticeHint}</p>
      {both('hours', 120)}
      {both('headline', 100)}
      {both('lead', 300)}
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 shrink-0 accent-main"
          checked={form.similar}
          onChange={() => set({ similar: !form.similar })}
        />
        {t.admin.similar}
      </label>
      <Problem>{error}</Problem>
      <div className="flex gap-3">
        <button className="button" aria-busy={busy}>
          {busy ? t.admin.saving : t.admin.saveInfo}
        </button>
        <button type="button" className="button second" onClick={onClose}>
          {t.admin.cancel}
        </button>
      </div>
    </form>
  );
}
