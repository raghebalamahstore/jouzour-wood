import { useState } from 'react';
import {
  Category,
  inLanguage,
  money,
  orderMessage,
  priceOf,
  Product,
  sections,
  similarMessage,
  Size,
  whatsapp,
} from '../shared/shop';
import { Grid, Tags } from './Card';
import { Lamp } from './Lamp';
import { usePage } from './page';
import { SizePicker } from './SizePicker';

export function Piece({
  product,
  products,
  categories,
}: {
  product: Product;
  products: Product[];
  categories: Category[];
}) {
  const { language, info, t, to } = usePage();
  const photos = [product.photo, ...product.more];
  const [photo, setPhoto] = useState(product.photo);
  const [size, setSize] = useState<Size>('small');
  const section = sections(categories).find((s) => s.ids.includes(product.type));
  const list = to('/pieces') + (section ? `?show=${section.category.id}` : '');
  const free = product.state === 'available';
  const price = priceOf(product, size);
  const more = products
    .filter((p) => p.id !== product.id && p.state === 'available' && section?.ids.includes(p.type))
    .slice(0, 4);

  return (
    <div className="wrap pt-4 md:pt-8">
      <a className="button second mb-5 gap-2" href={list}>
        {/* Points back: to the right in Arabic */}
        <svg
          viewBox="0 0 20 20"
          className="size-5 rtl:-scale-x-100"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path d="M12.5 4 6.5 10l6 6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {t.backTo(section ? inLanguage(section.category.name, language) : t.pieces)}
      </a>
      <div className="grid items-start gap-x-12 gap-y-6 md:grid-cols-2">
        <div className="grid min-w-0 gap-3">
          <span className={`photo mx-auto w-fit ${free ? '' : 'gone'}`}>
            <img
              src={photo}
              alt={inLanguage(product.name, language)}
              className="max-h-[80svh] w-auto!"
              style={{ viewTransitionName: `piece-${product.id}` }}
            />
          </span>
          {photos.length > 1 && (
            <div className="flex flex-wrap justify-center gap-2">
              {photos.map((address, i) => (
                <button
                  key={address}
                  type="button"
                  className="thumb"
                  aria-label={t.photoOf(i + 1, photos.length)}
                  aria-pressed={address === photo}
                  onClick={() => setPhoto(address)}
                >
                  <img src={address} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
          {product.id === 'block-lamp' && <Lamp t={t} />}
        </div>
        <div className="grid justify-items-start gap-5 md:sticky md:top-6">
          <div>
            <h1 className="text-4xl md:text-5xl">{inLanguage(product.name, language)}</h1>
          </div>
          <p className="max-w-prose text-lg">{inLanguage(product.text, language)}</p>
          {free ? (
            <>
              {product.kind && <p className="font-semibold text-main">{product.kind === 'one' ? t.one : t.again}</p>}
              {product.twoSizes && <SizePicker product={product} size={size} onSize={setSize} />}
              <p className={price ? 'font-display text-3xl font-bold' : 'text-quiet'} aria-live="polite">
                {price ? <bdi dir="ltr">{money(price)}</bdi> : t.askPrice}
              </p>
              <a
                className="button max-sm:w-full"
                href={whatsapp(
                  info.phone,
                  orderMessage(product, language, location.origin, product.twoSizes ? size : undefined),
                )}
                target="_blank"
                rel="noopener"
              >
                {t.order}
              </a>
              {product.type !== 'racket' && <p className="text-sm text-quiet">{t.grain}</p>}
            </>
          ) : (
            <>
              <Tags product={product} />
              <p className="text-lg">{product.state === 'sold' ? t.sold : t.gone}</p>
              {product.state === 'sold' && info.similar && (
                <>
                  <p>{t.similarText}</p>
                  <a
                    className="button max-sm:w-full"
                    href={whatsapp(info.phone, similarMessage(product, language, location.origin))}
                    target="_blank"
                    rel="noopener"
                  >
                    {t.similar}
                  </a>
                </>
              )}
              <a className="button second max-sm:w-full" href={list}>
                {t.seeOthers}
              </a>
            </>
          )}
        </div>
      </div>
      {more.length > 0 && (
        <section className="pt-16 md:pt-24" aria-labelledby="more">
          <h2 id="more" className="mb-6 text-3xl">
            {t.more}
          </h2>
          <Grid products={more} row />
        </section>
      )}
    </div>
  );
}
