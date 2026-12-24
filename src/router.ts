import { useEffect, useState } from 'preact/hooks';
import { flushSync } from 'preact/compat';

const read = () => location.hash.replace(/^#/, '') || '/';
export const TABS = ['/', '/linha', '/gastos', '/carro'];

// Cada entrada do histórico guarda sua posição: "Voltar" nunca sai do app e devolve a rolagem.
const stack: string[] = [];
const scrolls = new Map<number, number>();
let pos = 0, swapping = false, native = false;
history.scrollRestoration = 'manual';

type Move = 'fwd' | 'back' | 'tab';
const mark = (): Move => {
  const n = (history.state as { n?: number } | null)?.n;
  const from = pos, was = stack[pos], swapped = swapping;
  if (n == null) {
    pos = stack.length === 0 ? 0 : swapping ? pos : pos + 1;
    history.replaceState({ n: pos }, '');
    stack.length = pos;
    for (const k of scrolls.keys()) if (k >= pos) scrolls.delete(k);
  } else pos = n;
  swapping = false;
  stack[pos] = read();
  return n != null && n < from ? 'back' : swapped || (TABS.includes(was) && TABS.includes(read())) ? 'tab' : 'fwd';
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

/** Leva a linha do tempo até "Hoje". */
export function toNow(behavior: ScrollBehavior = 'instant') {
  const el = document.querySelector('[data-now]');
  if (!el) return false;
  scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight * 0.46, behavior });
  return true;
}
const settle = (move: Move) => {
  const y = scrolls.get(pos);
  if (move === 'back' && y != null) scrollTo({ top: y, behavior: 'instant' });
  else if (!toNow()) scrollTo({ top: 0, behavior: 'instant' });
};

export function useRoute() {
  const [path, set] = useState(read);
  useEffect(() => {
    settle('fwd');
    const pop = (e: PopStateEvent) => { native = !!(e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition; };
    const f = () => {
      scrolls.set(pos, scrollY);
      const move = mark();
      const apply = () => {
        flushSync(() => set(read())); settle(move);
        document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
      };
      document.documentElement.dataset.move = move;
      if (document.startViewTransition && !native && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(apply);
      else apply();
      native = false;
    };
    addEventListener('popstate', pop); addEventListener('hashchange', f);
    return () => { removeEventListener('popstate', pop); removeEventListener('hashchange', f); };
  }, []);
  return path;
}
