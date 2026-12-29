import type { Language } from './shop';

type Page = 'home' | 'pieces' | 'piece' | 'admin' | 'missing';
type Words = Record<Page, { title: string; description: string }>;

export const titles: Record<Language, Words> = {
  ar: {
    home: {
      title: 'جذور للأخشاب | إنارة وألواح تقطيع خشب مصنوعة يدوياً في عدلون',
      description: 'إنارة وألواح تقطيع وساعات من الخشب الطبيعي، نصنعها يدوياً في عدلون. اختر قطعتك واطلبها عبر واتساب.',
    },
    pieces: {
      title: 'كل القطع',
      description: 'إنارة وألواح تقطيع وساعات وحاملات سكاكين من الخشب الطبيعي. اختر واطلب عبر واتساب.',
    },
    piece: { title: 'قطعة', description: 'قطعة من الخشب الطبيعي مصنوعة يدوياً في عدلون.' },
    admin: { title: 'الإدارة', description: 'صفحة إدارة القطع.' },
    missing: { title: 'الصفحة غير موجودة', description: 'هذه الصفحة غير موجودة.' },
  },
  en: {
    home: {
      title: 'Jouzour Wood | Wood lamps and cutting boards made by hand in Aadloun',
      description:
        'Lamps, cutting boards and clocks from natural wood, made by hand in Aadloun, Lebanon. Choose a piece and order it on WhatsApp.',
    },
    pieces: {
      title: 'All pieces',
      description:
        'Lamps, cutting boards, clocks and knife holders from natural wood. Choose one and order it on WhatsApp.',
    },
    piece: { title: 'A piece', description: 'A piece of natural wood, made by hand in Aadloun.' },
    admin: { title: 'Admin', description: 'The page to manage the pieces.' },
    missing: { title: 'Page not found', description: 'This page does not exist.' },
  },
};
