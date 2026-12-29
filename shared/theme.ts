// Each theme with the color of its page. The other colors are in src/style.css
export const themes = { white: '#ffffff', wood: '#dcae74', night: '#1f1207' };
export type Theme = keyof typeof themes;
// What people see before they choose
export const firstTheme: Theme = 'white';

export function readTheme(cookies: string | null | undefined): Theme {
  const chosen = /(?:^|; )theme=(\w+)/.exec(cookies ?? '')?.[1];
  return chosen && Object.hasOwn(themes, chosen) ? (chosen as Theme) : firstTheme;
}
