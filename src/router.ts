import { useEffect, useState } from 'preact/hooks';
import { flushSync } from 'preact/compat';

const read = () => location.hash.replace(/^#/, '') || '/';

// Cada entrada do histórico guarda sua posição, para "Voltar" nunca sair do app.
const stack: string[] = [];
let pos = 0, swapping = false;
const mark = () => {
  const n = (history.state as { n?: number } | null)?.n;
  if (n == null) {
    pos = stack.length === 0 ? 0 : swapping ? pos : pos + 1;
    history.replaceState({ n: pos }, '');
    stack.length = pos;
  } else pos = n;
  swapping = false;
  stack[pos] = read();
};
mark();

export const go = (to: string) => { location.hash = to; };
export const swap = (to: string) => { if (read() === to) return; swapping = true; location.replace('#' + to); };
export const back = (fallback = '/') => { if (pos > 0) history.back(); else swap(fallback); };
/** Depois de apagar algo, volta até a primeira tela que não era sobre ele. */
export const leave = (id: string, fallback: string) => {
  for (let i = pos - 1; i >= 0; i--) if (stack[i] != null && !stack[i].includes(id)) return history.go(i - pos);
  swap(fallback);
};

export function useRoute() {
  const [path, set] = useState(read);
  useEffect(() => {
    const f = () => {
      mark();
      const apply = () => { flushSync(() => set(read())); scrollTo(0, 0); };
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(apply);
      else apply();
    };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return path;
}
