import { Catalog, inLanguage, Product, Section, sections, shop, whatsapp } from '../shared/shop';
import { Card } from './Card';
import { isSketch } from './cuts';
import { Hero } from './Hero';
import { usePage } from './page';
import { Rings } from './Rings';

// What people can still buy comes first
const sorted = (list: Product[]) => [
  ...list.filter((p) => p.state === 'available'),
  ...list.filter((p) => p.state !== 'available'),
];

export function Home({ products, categories }: Catalog) {
  const { language, t, to } = usePage();
  const filled = sections(categories)
    .map((section) => ({
      ...section,
      pieces: section.ids.flatMap((id) => sorted(products.filter((p) => p.type === id))),
    }))
    .filter((section) => section.pieces.length > 0);
  const real = filled.filter(({ pieces }) => !pieces.every(isSketch));
  const [first, ...others] = real;
  // The lamp that lights up has its own place below
  const shelf = (first?.pieces ?? []).filter((p) => p.id !== 'ring-lamp').slice(0, 4);

  return (
    <>
      <section className="wrap pt-6 md:pt-10">
        <h1 className="text-3xl md:text-5xl">{t.homeTitle}</h1>
        <nav aria-label={t.show} className="mt-4 flex flex-wrap gap-2">
          {filled.map(({ category }) => (
            <a key={category.id} className="choice" href={`${to('/pieces')}?show=${category.id}`}>
              {inLanguage(category.name, language)}
            </a>
          ))}
        </nav>
      </section>

      {first && shelf.length > 0 && (
        <section className="wrap pt-10 md:pt-14" aria-labelledby={first.category.id}>
          <SectionHead section={first} count={first.pieces.length} />
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-7">
            {shelf.map((product) => (
              <li key={product.id}>
                <Card product={product} shelf />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Full rows only: four pieces, or two in half of the width */}
      <div className="wrap grid gap-x-7 md:grid-cols-4">
        {others.map((section) => {
          const { category, pieces } = section;
          const shown = pieces.filter((p) => !isSketch(p)).slice(0, pieces.length < 4 ? 2 : 4);
          const wide = shown.length > 2;
          return (
            <section
              key={category.id}
              className={`min-w-0 pt-16 md:pt-24 ${wide ? 'md:col-span-4' : 'md:col-span-2'}`}
              aria-labelledby={category.id}
            >
              <SectionHead section={section} count={pieces.length} />
              <ul className={`grid grid-cols-2 gap-x-4 gap-y-8 md:gap-x-7 ${wide ? 'md:grid-cols-4' : ''}`}>
                {shown.map((product) => (
                  <li key={product.id}>
                    <Card product={product} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <Hero products={products} />

      <section id="about" className="soil story" aria-labelledby="roots">
        <Rings />
        <div className="story-text">
          <h2 id="roots" className="text-3xl md:text-5xl">
            {t.rootsTitle}
          </h2>
          <p className="mt-5 max-w-md text-lg text-quiet">{t.roots}</p>
        </div>
        <img src="/photos/cage-lamp.webp" width="1000" height="1095" alt="" loading="lazy" />
      </section>

      <section className="bg-tint py-16 md:py-24" aria-labelledby="how">
        <div className="wrap">
          <h2 id="how" className="text-3xl md:text-5xl">
            {t.howTitle}
          </h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {t.how.map((step, i) => (
              <li key={step.name} className="grid grid-cols-[auto_1fr] gap-x-4 border-t-2 border-ink pt-4">
                <span className="font-display text-4xl leading-none font-bold text-main" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-xl">{step.name}</h3>
                  <p className="mt-1 text-quiet">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}

function SectionHead({ section: { category }, count }: { section: Section; count: number }) {
  const { language, t, to } = usePage();
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div className="min-w-0">
        <h2 id={category.id} className="text-3xl wrap-break-word md:text-5xl">
          {inLanguage(category.name, language)}
        </h2>
        <p className="mt-2 max-w-md text-quiet">{inLanguage(category.text, language)}</p>
      </div>
      <a className="link" href={`${to('/pieces')}?show=${category.id}`}>
        {t.seeAll(count)}
      </a>
    </div>
  );
}

export function Contact() {
  const { language, info, t } = usePage();
  const link = 'underline decoration-1 underline-offset-4 hover:decoration-2';
  return (
    <section id="contact" className="wrap grid gap-8 py-16 md:grid-cols-2 md:py-20" aria-labelledby="ask">
      <div>
        <h2 id="ask" className="text-3xl md:text-5xl">
          {t.contactTitle}
        </h2>
        <a className="button mt-6" href={whatsapp(info.phone, t.hello)} target="_blank" rel="noopener">
          {t.chat}
        </a>
      </div>
      <ul className="grid content-start gap-4 text-lg">
        <li>
          <a className={link} href={`tel:${info.phone.replace(/ /g, '')}`} aria-label={`${t.call}: ${info.phone}`}>
            <bdi dir="ltr">{info.phone}</bdi>
          </a>
        </li>
        {info.instagram && (
          <li>
            <a className={link} href={`https://www.instagram.com/${info.instagram}/`} target="_blank" rel="noopener">
              <bdi dir="ltr">@{info.instagram}</bdi>
            </a>
          </li>
        )}
        <li>
          {shop.place[language]}
          <br />
          <a className={`${link} text-base`} href={shop.map} target="_blank" rel="noopener">
            {t.mapLink}
          </a>
        </li>
        {inLanguage(info.hours, language) && (
          <li>
            <span className="block text-base text-quiet">{t.hours}</span>
            {inLanguage(info.hours, language)}
          </li>
        )}
      </ul>
    </section>
  );
}
