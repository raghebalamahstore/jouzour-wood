import type { Language } from './shop';

export type Route = {
  language: Language;
  path: string;
  page: 'home' | 'pieces' | 'piece' | 'admin' | 'missing';
  id?: string;
};

// Arabic is at /, English at /en
// The address of the admin page is secret, so the server says when this is it
export function readRoute(pathname: string, admin = false): Route {
  const english = pathname === '/en' || pathname.startsWith('/en/');
  const language = english ? 'en' : 'ar';
  const path = (english ? pathname.slice(3) : pathname).replace(/\/+$/, '') || '/';
  const at = { language, path } as const;
  if (path === '/') return { ...at, page: 'home' };
  if (path === '/pieces') return { ...at, page: 'pieces' };
  if (admin) return { ...at, page: 'admin' };
  const id = /^\/pieces\/([\w-]{1,60})$/.exec(path)?.[1];
  return id ? { ...at, page: 'piece', id } : { ...at, page: 'missing' };
}
