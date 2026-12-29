import { readRoute } from '../shared/route';
import { address, Catalog, inLanguage, starterInfo, Language, Product, shop } from '../shared/shop';
import { Theme, themes } from '../shared/theme';
import { titles } from '../shared/titles';

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (letter) => `&#${letter.charCodeAt(0)};`).replace(/\s+/g, ' ');

// Puts the title, the sharing picture and the pieces into the page, so Google and WhatsApp can read them
export function document(shell: string, url: URL, list: Catalog | null, theme: Theme, secret = false) {
  // Only one step deep: /address or /en/address
  const admin = secret && /^(\/en)?\/[\w-]+\/?$/.test(url.pathname);
  const route = readRoute(url.pathname, admin);
  const { language, path } = route;
  const product = list?.products.find((p) => p.id === route.id);
  // Without the list nobody knows whether a piece exists
  const missing = route.page === 'missing' || (route.page === 'piece' && list !== null && !product);
  const hidden = missing || route.page === 'admin';
  const page = missing ? 'missing' : route.page;
  const info = list?.info ?? starterInfo;
  const words = titles[language];
  const title = product ? inLanguage(product.name, language) : words[page].title;
  const description = (product && inLanguage(product.text, language)) || words[page].description;
  const full = page === 'home' ? title : `${title} | ${shop.name[language]}`;
  const image = url.origin + (product?.photo ?? '/og.jpg');
  const here = (to: Language) => url.origin + address(to, path);

  const head = [
    `<title>${escape(full)}</title>`,
    `<meta name="description" content="${escape(description)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${escape(shop.name[language])}">`,
    `<meta property="og:title" content="${escape(full)}">`,
    `<meta property="og:description" content="${escape(description)}">`,
    `<meta property="og:image" content="${escape(image)}">`,
    `<meta property="og:url" content="${escape(here(language))}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    ...(hidden
      ? ['<meta name="robots" content="noindex">']
      : [
          `<link rel="canonical" href="${escape(here(language))}">`,
          `<link rel="alternate" hreflang="ar" href="${escape(here('ar'))}">`,
          `<link rel="alternate" hreflang="en" href="${escape(here('en'))}">`,
        ]),
    page === 'home' &&
      code('application/ld+json', '', {
        '@context': 'https://schema.org',
        '@type': 'LocalBusiness',
        name: shop.name.en,
        alternateName: shop.name.ar,
        url: url.origin,
        image,
        telephone: info.phone.replace(/ /g, ''),
        address: { '@type': 'PostalAddress', addressLocality: 'Aadloun', addressCountry: 'LB' },
        ...(info.instagram ? { sameAs: [`https://www.instagram.com/${info.instagram}/`] } : {}),
      }),
  ];
  // Functions, because a $ in a name means something in a plain replacement
  const html = shell
    .replace(
      /<html[^>]*>/,
      () =>
        `<html lang="${language}" dir="${language === 'ar' ? 'rtl' : 'ltr'}"${admin ? ' data-admin' : ''} data-theme="${theme}">`,
    )
    .replace(/(name="theme-color" content=")[^"]*/, `$1${themes[theme]}`)
    .replace('<!--head-->', () => head.filter(Boolean).join('\n    '))
    .replace('<!--data-->', () => (list ? code('application/json', ' id="catalog"', list) : ''));
  return { html, status: missing ? 404 : 200, hidden };
}

const code = (type: string, more: string, data: unknown) =>
  `<script type="${type}"${more}>${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

export const robots = (origin: string) => `User-agent: *\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`;

export function sitemap(origin: string, list: Product[]) {
  const paths = ['/', '/pieces', ...list.map((p) => `/pieces/${p.id}`)];
  const urls = paths.flatMap((path) => (['ar', 'en'] as const).map((l) => origin + address(l, path)));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${escape(u)}</loc></url>`).join('\n')}\n</urlset>\n`;
}
