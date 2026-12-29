import { useEffect, useRef, useState } from 'react';
import { inLanguage, Product } from '../shared/shop';
import { priceText } from './Card';
import { usePage } from './page';
import { Rings } from './Rings';

const calm = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// The trunk ring lamp is off. It lights up when people reach it
export function Hero({ products }: { products: Product[] }) {
  const { language, info, t, to } = usePage();
  const [lit, setLit] = useState(calm);
  const lampBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (calm() || !lampBox.current || !globalThis.IntersectionObserver) return;
    let timer = 0;
    const watch = new IntersectionObserver(
      ([seen]) => {
        if (!seen.isIntersecting) return;
        watch.disconnect();
        timer = window.setTimeout(() => setLit(true), 600);
      },
      { threshold: 0.5 },
    );
    watch.observe(lampBox.current);
    return () => {
      watch.disconnect();
      clearTimeout(timer);
    };
  }, []);

  const headline = inLanguage(info.headline, language);
  const lamp = products.find((p) => p.id === 'ring-lamp' && p.state === 'available');
  const price = lamp && priceText(lamp);
  return (
    <section className={`hero mt-16 md:mt-28 ${lit ? 'lit' : ''}`} aria-labelledby="light">
      <div className="hero-back" aria-hidden="true">
        <div className="glow" />
        <Rings />
      </div>
      <div className="wrap">
        <div className="hero-text">
          {/* The shop writes the headline. A long one needs smaller letters */}
          <h2 id="light" className={headline.length > 32 ? 'text-4xl lg:text-6xl' : 'text-5xl md:text-6xl lg:text-8xl'}>
            {headline}
          </h2>
          <p className="mt-4 max-w-md text-lg md:text-xl">{inLanguage(info.lead, language)}</p>
          <a className="button mt-6" href={to(lamp ? `/pieces/${lamp.id}` : '/pieces')}>
            {lamp ? t.seePiece : t.seePieces}
          </a>
        </div>
      </div>
      <div className="hero-lamp" ref={lampBox}>
        <img src="/cut/ring-off.webp" width="685" height="762" alt={t.heroLabel} loading="lazy" />
        <img src="/cut/ring-on.webp" width="685" height="762" alt="" className="on" loading="lazy" />
      </div>
      <div className="hero-foot">
        <button type="button" className="switch" onClick={() => setLit(!lit)}>
          <span className="switch-knob" aria-hidden="true" />
          {lit ? t.lightOff : t.lightOn}
        </button>
        {lamp && (
          <a className="link gap-2" href={to(`/pieces/${lamp.id}`)}>
            {inLanguage(lamp.name, language)}
            {price && <bdi dir="ltr">{price}</bdi>}
          </a>
        )}
      </div>
    </section>
  );
}
