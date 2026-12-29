import { useState } from 'react';
import {
  inLanguage,
  money,
  orderMessage,
  priceOf,
  Product,
  similarMessage,
  Size,
  sizes,
  sizeText,
  whatsapp,
} from '../shared/shop';
import { cutOf } from './cuts';
import { usePage } from './page';

export function Tags({ product }: { product: Product }) {
  const { t } = usePage();
  if (product.state !== 'available')
    return (
      <span className="rounded-xs bg-ink px-2.5 py-0.5 text-sm font-semibold text-page">{t.states[product.state]}</span>
    );
  return null;
}

export const priceText = (product: Product) => {
  const prices = [product.price, product.twoSizes ? product.priceLarge : null].filter((p) => p !== null);
  return prices.map(money).join(' / ');
};

// On the shelf a piece stands without its background, and its photo shows when the mouse is on it
export function Card({ product, shelf = false }: { product: Product; shelf?: boolean }) {
  const { language, info, t, to } = usePage();
  const name = inLanguage(product.name, language);
  const page = to(`/pieces/${product.id}`);
  const price = priceText(product);
  const free = product.state === 'available';
  const cut = shelf ? cutOf(product) : null;
  return (
    <div className="flex h-full flex-col">
      <a href={page} className="group block">
        <span className={`${shelf ? 'stand' : 'photo aspect-3/4'} ${free ? '' : 'gone'}`}>
          {cut && <img src={cut.src} alt="" loading="lazy" className="cut" style={{ height: `${cut.tall}%` }} />}
          <img
            src={product.photo}
            alt=""
            loading="lazy"
            className={cut ? 'room' : ''}
            style={{ objectPosition: `${product.focus}% 50%`, viewTransitionName: `piece-${product.id}` }}
          />
          <span className="absolute start-2.5 top-2.5 z-1 flex">
            <Tags product={product} />
          </span>
        </span>
        <h3 className={`mt-3 group-hover:underline ${shelf ? 'text-xl' : 'text-lg'}`}>{name}</h3>
      </a>
      {/* At the bottom, so the buttons of a row line up when one name is longer */}
      {(price || free) && (
        <p className={`mt-auto pt-1 ${price ? 'font-semibold' : 'text-quiet'}`}>
          {price ? <bdi dir="ltr">{price}</bdi> : t.priceShort}
        </p>
      )}
      {free && <OrderButton product={product} name={name} />}
      {product.state === 'sold' && info.similar && (
        <a
          className="link mt-1 self-start"
          aria-label={`${t.similar}: ${name}`}
          href={whatsapp(info.phone, similarMessage(product, language, location.origin))}
          target="_blank"
          rel="noopener"
        >
          {t.similar}
        </a>
      )}
    </div>
  );
}

// A board asks for its size first, with the price of each
function OrderButton({ product, name }: { product: Product; name: string }) {
  const { language, info, t } = usePage();
  const [asking, setAsking] = useState(false);
  const look = 'button second mt-3 min-h-11! px-4! py-1.5! max-sm:w-full sm:self-start';
  const label = `${t.orderShort}: ${name}`;
  const order = (size?: Size) => whatsapp(info.phone, orderMessage(product, language, location.origin, size));
  if (!product.twoSizes)
    return (
      <a className={look} aria-label={label} href={order()} target="_blank" rel="noopener">
        {t.orderShort}
      </a>
    );
  return (
    <>
      <button type="button" className={look} aria-label={label} aria-haspopup="dialog" onClick={() => setAsking(true)}>
        {t.orderShort}
      </button>
      {asking && (
        <dialog
          ref={(box) => {
            if (box && !box.open) box.showModal();
          }}
          className="ask"
          aria-label={`${t.size}: ${name}`}
          onClose={() => setAsking(false)}
          onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}
        >
          <div className="grid gap-3 p-5">
            <p className="font-display text-xl font-bold">{name}</p>
            <p className="text-quiet">{t.size}</p>
            {(Object.keys(sizes) as Size[]).map((size) => {
              const price = priceOf(product, size);
              return (
                <a
                  key={size}
                  className="choice min-h-14! justify-between! gap-4"
                  href={order(size)}
                  target="_blank"
                  rel="noopener"
                  onClick={() => setAsking(false)}
                >
                  <span>{sizeText(size, language)}</span>
                  <span className="font-bold">{price ? <bdi dir="ltr">{money(price)}</bdi> : t.priceShort}</span>
                </a>
              );
            })}
            <button type="button" className="link justify-self-center" onClick={() => setAsking(false)}>
              {t.close}
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}

export function Grid({ products, row = false }: { products: Product[]; row?: boolean }) {
  return (
    <ul
      className={`grid grid-cols-2 gap-x-4 gap-y-8 md:gap-x-6 ${row ? 'md:grid-cols-4' : 'md:grid-cols-3 lg:grid-cols-4'}`}
    >
      {products.map((product) => (
        <li key={product.id}>
          <Card product={product} />
        </li>
      ))}
    </ul>
  );
}
