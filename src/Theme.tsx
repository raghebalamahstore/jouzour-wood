import { useEffect, useRef, useState } from 'react';
import { readTheme, Theme as Name, themes } from '../shared/theme';
import { usePage } from './page';

function show(theme: Name) {
  const change = () => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themes[theme]);
  };
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (document.startViewTransition && !calm) document.startViewTransition(change);
  else change();
  // The server reads it, so the next page opens in this theme at once
  document.cookie = `theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export function Theme() {
  const { t } = usePage();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(() => readTheme(document.cookie));
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    const away = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        className="flex size-11 items-center justify-center rounded hover:bg-tint"
        aria-label={t.theme}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <svg viewBox="0 0 24 24" className="size-6 fill-none stroke-current" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 3a9 9 0 0 1 0 18z" className="fill-current" />
        </svg>
      </button>
      {open && (
        <div
          role="group"
          aria-label={t.theme}
          className="menu absolute end-0 top-full z-20 mt-1 grid w-44 gap-1 rounded border border-line bg-page p-2"
        >
          {(Object.keys(themes) as Name[]).map((name) => (
            <button
              key={name}
              type="button"
              className="choice justify-start! gap-3 border-transparent!"
              aria-pressed={theme === name}
              onClick={() => {
                setTheme(name);
                show(name);
              }}
            >
              <span
                className="size-6 rounded-full border border-edge"
                style={{ background: themes[name] }}
                aria-hidden="true"
              />
              {t.themes[name]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
