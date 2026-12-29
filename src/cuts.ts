import type { Product } from '../shared/shop';

// Pictures without a background, in public/cut. The number is how tall the piece stands: 100 fills its place.
// A piece that is not here, or has a new photo from the admin page, shows its normal photo
const tall: Record<string, number> = {
  'axe-lamp': 92,
  'cage-lamp': 82,
  'rope-friends': 80,
  'stone-lamp': 96,
  'block-lamp': 62,
  'bent-branch-lamp': 82,
  'tube-lamp': 88,
  'forked-lamp': 78,
  'half-log-lamp': 66,
  'brick-lamp': 90,
  'round-board': 80,
  'slab-clock': 100,
  'three-plank-clock': 84,
  couple: 84,
  'heart-candle': 84,
};

export function cutOf(product: Product) {
  const name = /^\/photos\/([\w-]+)\.webp$/.exec(product.photo)?.[1] ?? '';
  return Object.hasOwn(tall, name) ? { src: `/cut/${name}.webp`, tall: tall[name] } : null;
}

// Only a drawing for now, so the home page waits for a real photo
export const isSketch = (product: Product) => product.photo === '/photos/racket.webp';
