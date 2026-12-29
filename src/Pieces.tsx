import { Catalog, inLanguage, sections } from '../shared/shop';
import { Grid } from './Card';
import { usePage } from './page';

export function Pieces({ products, categories }: Catalog) {
  const { language, t, to } = usePage();
  const show = new URLSearchParams(location.search).get('show');
  const every = sections(categories);
  const chosen = every.find((s) => s.category.id === show);
  // Customers do not see an empty section
  const filled = every.filter((s) => products.some((p) => s.ids.includes(p.type)));
  const list = chosen ? filled.filter((s) => s === chosen) : filled;

  return (
    <div className="wrap pt-6 md:pt-10">
      <h1 className="text-4xl wrap-break-word md:text-6xl">
        {chosen ? inLanguage(chosen.category.name, language) : t.pieces}
      </h1>
      <nav aria-label={t.show} className="mt-6 flex flex-wrap gap-2">
        <a className="choice" href={to('/pieces')} aria-current={chosen ? undefined : 'page'}>
          {t.all}
        </a>
        {filled.map((section) => (
          <a
            key={section.category.id}
            className="choice"
            href={`${to('/pieces')}?show=${section.category.id}`}
            aria-current={section === chosen ? 'page' : undefined}
          >
            {inLanguage(section.category.name, language)}
          </a>
        ))}
      </nav>
      {!list.length && <p className="py-16 text-lg">{t.empty}</p>}
      {list.map(({ category, below }) => {
        const name = inLanguage(category.name, language);
        return (
          <section key={category.id} className="pt-10 not-last:pb-6" aria-label={name}>
            {!chosen && <h2 className="text-3xl wrap-break-word md:text-4xl">{name}</h2>}
            <p className="mt-2 mb-6 text-quiet">{inLanguage(category.text, language)}</p>
            {[category, ...below].map((part) => {
              const some = products.filter((p) => p.type === part.id);
              return (
                some.length > 0 && (
                  <div key={part.id} className="not-last:mb-12">
                    {part !== category && <h3 className="mb-5 text-2xl">{inLanguage(part.name, language)}</h3>}
                    <Grid products={some} />
                  </div>
                )
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
