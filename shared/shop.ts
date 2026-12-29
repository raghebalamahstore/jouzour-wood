// Facts about the shop

export type Language = 'ar' | 'en';
export type Both = Record<Language, string>;

export const shop = {
  name: { ar: 'جذور للأخشاب', en: 'Jouzour Wood' } as Both,
  place: { ar: 'عدلون، لبنان', en: 'Aadloun, Lebanon' } as Both,
  map: 'https://www.google.com/maps/search/?api=1&query=Aadloun%2C+Lebanon',
};

// What the admin can change under "Shop info". This is what the website starts with
export type Info = {
  // For calls and for WhatsApp
  phone: string;
  // Empty: not shown. The same for the hours and the notice
  instagram: string;
  headline: Both;
  lead: Both;
  hours: Both;
  // A line above every page, such as "closed this week"
  notice: Both;
  // People can ask for a piece like one that is sold
  similar: boolean;
};
export const starterInfo: Info = {
  phone: '+961 71 109 205',
  instagram: 'jouzorwood',
  headline: {
    ar: 'خشب يضيء بيتك',
    en: 'Wood that lights your home',
  },
  lead: {
    ar: 'إنارة وألواح تقطيع وساعات نصنعها بأيدينا في عدلون، ونترك الخشب على شكله كما كبر.',
    en: 'Lamps, cutting boards and clocks, made by hand in Aadloun. We keep the shape the wood grew into.',
  },
  hours: { ar: '', en: '' },
  notice: { ar: '', en: '' },
  similar: true,
};

export const latinDigits = (text: string) => text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));

// With the code of the country, or WhatsApp cannot find it. Lebanese numbers may come without it
export function readPhone(typed: string): string | null {
  const clean = latinDigits(typed)
    .replace(/[\s().-]/g, '')
    .replace(/^00/, '+');
  if (/^\+[1-9]\d{7,14}$/.test(clean)) return clean.replace(/^\+961(\d{1,2})(\d{3})(\d{3})$/, '+961 $1 $2 $3');
  if (/^961\d{7,8}$/.test(clean)) return readPhone(`+${clean}`);
  if (/^(0\d{7,8}|[1-9]\d{6,7})$/.test(clean)) return readPhone(`+961${clean.replace(/^0/, '')}`);
  return null;
}

// Every board comes in these two sizes, in centimetres
export const sizes = {
  small: { long: 39, wide: 22 },
  large: { long: 45, wide: 26 },
};
export const thickness = 2.5;
export type Size = keyof typeof sizes;

// The admin makes these. "under" puts one below another, like small lamps below the lamps
export type Category = { id: string; name: Both; text: Both; under: string | null };
// These two stay special when the admin gives them another name
export const isLamp = (category: string) => category === 'lamp';
export const hasSizes = (category: string) => category === 'board';

// The parts of the shop, in the order of the admin, each with the categories below it
export const sections = (categories: Category[]) =>
  categories
    .filter((c) => !c.under)
    .map((category) => {
      const below = categories.filter((c) => c.under === category.id);
      return { category, below, ids: [category.id, ...below.map((c) => c.id)] };
    });
export type Section = ReturnType<typeof sections>[number];

export const states = ['available', 'sold', 'unavailable'] as const;
export const kinds = ['one', 'again'] as const;

export type Product = {
  id: string;
  // The id of its category
  type: string;
  name: Both;
  text: Both;
  // Address of the picture on this website
  photo: string;
  // More pictures of the same piece
  more: string[];
  // Which part of a wide picture the lists show: 0 is its left edge, 100 its right edge
  focus: number;
  state: (typeof states)[number];
  // Only one was made, or it can be made again. null: the shop has not said
  kind: (typeof kinds)[number] | null;
  twoSizes: boolean;
  // In US cents. null: people ask on WhatsApp. With two sizes this is the small one
  price: number | null;
  priceLarge: number | null;
};

// More pictures than this make the page slow
export const mostPhotos = 6;

export type Catalog = { products: Product[]; categories: Category[]; info: Info };

export const inLanguage = (text: Both, language: Language) => text[language] || text.ar || text.en;

export const home = (language: Language) => (language === 'ar' ? '/' : '/en');
export const address = (language: Language, path: string) =>
  path === '/' ? home(language) : (language === 'ar' ? '' : '/en') + path;

export const whatsapp = (phone: string, message: string) =>
  `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;

export const sizeText = (size: Size, language: Language) => {
  const { long, wide } = sizes[size];
  return language === 'ar'
    ? `${size === 'small' ? 'صغير' : 'كبير'}، ${long} × ${wide} سم`
    : `${size === 'small' ? 'Small' : 'Large'}, ${long} × ${wide} cm`;
};

export const priceOf = (product: Product, size?: Size) =>
  product.twoSizes && size === 'large' ? product.priceLarge : product.price;

// The link at the end shows the shop which piece it is, with its picture
export function orderMessage(product: Product, language: Language, origin: string, size?: Size) {
  const ar = language === 'ar';
  const price = priceOf(product, size);
  return [
    ar ? 'مرحباً، أريد هذه القطعة:' : 'Hello, I would like this piece:',
    inLanguage(product.name, language),
    size && (ar ? 'المقاس: ' : 'Size: ') + sizeText(size, language),
    price ? (ar ? 'السعر: ' : 'Price: ') + money(price) : ar ? 'كم سعرها؟' : 'What is its price?',
    origin + address(language, `/pieces/${product.id}`),
  ]
    .filter(Boolean)
    .join('\n');
}

export function similarMessage(product: Product, language: Language, origin: string) {
  const ar = language === 'ar';
  return [
    ar ? 'مرحباً، بيعت هذه القطعة، وأريد قطعة تشبهها:' : 'Hello, this piece is sold, and I would like one like it:',
    inLanguage(product.name, language),
    ar ? 'هل يمكن ذلك؟ وكم السعر؟' : 'Is that possible, and what is the price?',
    origin + address(language, `/pieces/${product.id}`),
  ].join('\n');
}

export function money(cents: number) {
  return `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
}
