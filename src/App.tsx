import { lazy, ReactNode, Suspense, useCallback, useEffect, useState } from 'react';
import type { Route } from '../shared/route';
import { address, Catalog, inLanguage, shop, starterInfo } from '../shared/shop';
import { Contact, Home } from './Home';
import { Logo } from './Logo';
import { PageContext, usePage } from './page';
import { Piece } from './Piece';
import { Pieces } from './Pieces';
import { roots } from './drawings';
import { Theme } from './Theme';

const Admin = lazy(() => import('./Admin'));

export function App({ route, first }: { route: Route; first: Catalog | null }) {
  const [catalog, setCatalog] = useState(first);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      const answer = await fetch('/api/catalog');
      if (!answer.ok) throw new Error();
      setCatalog((await answer.json()) as Catalog);
    } catch {
      setFailed(true);
    }
  }, []);
  // The page normally brings the list with it
  useEffect(() => {
    if (!first) void load();
  }, [first, load]);

  return (
    <PageContext value={{ language: route.language, info: catalog?.info ?? starterInfo }}>
      <Shell route={route}>
        <Page route={route} catalog={catalog} failed={failed} load={load} />
      </Shell>
    </PageContext>
  );
}

type PageProps = { route: Route; catalog: Catalog | null; failed: boolean; load: () => Promise<void> };
function Page({ route, catalog, failed, load }: PageProps) {
  const { t, to } = usePage();
  if (route.page !== 'missing') {
    if (failed && !catalog)
      return (
        <div className="wrap py-24" role="alert">
          <p className="mb-6 text-2xl">{t.failed}</p>
          <button type="button" className="button" onClick={load}>
            {t.retry}
          </button>
        </div>
      );
    if (!catalog) return <p className="wrap py-24 text-quiet">{t.loading}</p>;
    if (route.page === 'home') return <Home {...catalog} />;
    if (route.page === 'pieces') return <Pieces {...catalog} />;
    if (route.page === 'admin')
      return (
        <Suspense fallback={<p className="wrap py-24 text-quiet">{t.loading}</p>}>
          <Admin {...catalog} reload={load} />
        </Suspense>
      );
    const product = catalog.products.find((p) => p.id === route.id);
    if (product) return <Piece product={product} {...catalog} />;
  }
  return (
    <div className="wrap py-24">
      <h1 className="text-4xl md:text-6xl">{t.missing}</h1>
      <p className="mt-4 mb-6 text-lg text-quiet">{t.missingText}</p>
      <a className="button" href={to('/pieces')}>
        {t.seePieces}
      </a>
    </div>
  );
}

function Shell({ route, children }: { route: Route; children: ReactNode }) {
  const { language, info, t, to } = usePage();
  const other = language === 'ar' ? 'en' : 'ar';
  const link =
    'flex min-h-11 items-center font-medium underline-offset-8 hover:underline aria-[current]:underline decoration-2';
  const query = route.page === 'pieces' ? location.search : '';
  return (
    <>
      <a href="#main" className="button absolute start-2 -top-24 z-10 focus:top-2">
        {t.skip}
      </a>
      {inLanguage(info.notice, language) && (
        <aside aria-label={t.notice} className="bg-ink px-4 py-2.5 text-center font-medium wrap-break-word text-page">
          {inLanguage(info.notice, language)}
        </aside>
      )}
      <header className="relative z-2 wrap flex flex-wrap items-center gap-x-6 pt-3">
        <a href={to('/')} className="me-auto flex items-center gap-3" aria-label={shop.name[language]}>
          <Logo small className="size-16" />
          <span className="font-display text-2xl leading-tight font-bold">{shop.name[language]}</span>
        </a>
        <nav aria-label={t.menu} className="flex gap-x-6 max-sm:order-last max-sm:w-full max-sm:gap-x-5">
          <a className={link} href={to('/pieces')} aria-current={route.page === 'pieces' ? 'page' : undefined}>
            {t.pieces}
          </a>
          <a className={link} href={`${to('/')}#about`}>
            {t.about}
          </a>
          <a className={link} href="#contact">
            {t.contact}
          </a>
          <div className="ms-auto">
            <Theme />
          </div>
        </nav>
        <a className={link} href={address(other, route.path) + query} lang={other} hrefLang={other}>
          {t.other}
        </a>
      </header>
      <main id="main" tabIndex={-1} className="overflow-x-clip outline-none">
        {children}
      </main>
      {/* The ground under every page, with the roots of the shop in it */}
      <footer className={`soil ${route.page === 'home' ? '' : 'mt-20'}`}>
        {route.page !== 'admin' && (
          <>
            <Roots whole={route.page === 'home'} />
            <Contact />
          </>
        )}
        <div className="wrap flex items-center gap-4 py-10 max-sm:flex-col">
          <Logo className="size-44" />
          <p className="text-sm text-quiet">
            {shop.name[language]}
            <br />
            {shop.place[language]}
          </p>
        </div>
      </footer>
    </>
  );
}

const widths = [5, 2.6, 1.3];
function Roots({ whole }: { whole: boolean }) {
  return (
    <div className={`roots overflow-hidden ${whole ? '' : 'h-44 md:h-56'}`}>
      <svg
        viewBox="-105 0 1210 479"
        className="mx-auto w-full max-w-6xl max-md:-ms-[25%] max-md:w-[150%] max-md:max-w-none"
        aria-hidden="true"
      >
        {roots.map((d, i) => (
          <path key={i} d={d} pathLength={1} strokeWidth={widths[i]} className="root" />
        ))}
      </svg>
    </div>
  );
}
