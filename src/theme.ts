export type Theme = 'auto' | 'light' | 'dark';
const system = matchMedia('(prefers-color-scheme: dark)');
export const getTheme = (): Theme => { try { return (localStorage.getItem('theme') as Theme) || 'auto'; } catch { return 'auto'; } };
const apply = () => {
  const t = getTheme(), dark = t === 'dark' || (t === 'auto' && system.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector<HTMLMetaElement>('meta[name=theme-color]')!.content = dark ? '#0b0d0d' : '#f6f7f6';
};
export const setTheme = (t: Theme) => { try { localStorage.setItem('theme', t); } catch { /* segue só nesta sessão */ } apply(); };
system.addEventListener('change', apply);
