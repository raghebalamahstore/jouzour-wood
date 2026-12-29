import { money, priceOf, Product, Size, sizes, sizeText, thickness } from '../shared/shop';
import { usePage } from './page';

// Both boards beside an A4 page, in their real proportions. One unit is one centimetre
type Props = { product: Product; size: Size; onSize: (size: Size) => void };
export function SizePicker({ product, size, onSize }: Props) {
  const { language, t } = usePage();
  const { long, wide } = sizes[size];
  return (
    <fieldset>
      <legend className="mb-3 font-semibold">{t.size}</legend>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(sizes) as Size[]).map((key) => (
          <label key={key} className="choice cursor-pointer flex-col">
            <input type="radio" name="size" className="sr-only" checked={size === key} onChange={() => onSize(key)} />
            <span>{sizeText(key, language)}</span>
            {priceOf(product, key) && (
              <bdi dir="ltr" className="font-bold">
                {money(priceOf(product, key)!)}
              </bdi>
            )}
          </label>
        ))}
      </div>
      <svg viewBox="0 0 64 49" role="img" aria-label={t.sizePicture} className="mt-4 w-full max-w-sm rounded bg-tint">
        <g
          className="fill-ink transition-transform duration-300 ease-soft"
          style={{ transform: `translate(${18 - wide / 2}px, ${47 - long}px) scale(${wide}, ${long})` }}
        >
          <path
            fillRule="evenodd"
            d="M.06 0H.94Q1 0 1 .04V.96Q1 1 .94 1H.06Q0 1 0 .96V.04Q0 0 .06 0M.35 .05Q.3 .05 .3 .075T.35 .1H.65Q.7 .1 .7 .075T.65 .05Z"
          />
        </g>
        <rect x="38" y="17.300" width="21" height="29.700" className="fill-page stroke-quiet" strokeWidth="0.300" />
        <text x="48.500" y="33.500" textAnchor="middle" className="fill-quiet text-[3.500px] font-semibold">
          A4
        </text>
      </svg>
      <p className="mt-2 text-sm text-quiet">{t.sizeNote(thickness)}</p>
    </fieldset>
  );
}
