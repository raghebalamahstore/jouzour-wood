import { createContext, useContext } from 'react';
import { address, Info, Language, starterInfo } from '../shared/shop';
import { Text, texts } from './text';

type Page = { language: Language; info: Info };
export const PageContext = createContext<Page>({ language: 'ar', info: starterInfo });

export function usePage(): Page & { t: Text; to: (path: string) => string } {
  const { language, info } = useContext(PageContext);
  return { language, info, t: texts[language], to: (path) => address(language, path) };
}
