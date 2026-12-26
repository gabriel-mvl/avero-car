import { useEffect, useState } from 'preact/hooks';
import { flushSync } from 'preact/compat';

const read = () => location.hash.replace(/^#/, '') || '/';
export const TABS = ['/', '/linha', '/gastos', '/carro'];

// Cada entrada do histórico guarda sua posição: "Voltar" nunca sai do app e devolve a rolagem.
const stack: string[] = [];
const scrolls = new Map<number, number>();
let pos = 0, swapping = false, native = false;
history.scrollRestoration = 'manual';

type Move = 'fwd' | 'back' | 'tab' | 'next' | 'prev';
let turn: 'next' | 'prev' | undefined;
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
/** Troca de tela sem criar um passo novo em Voltar. Com `dir`, a ficha desliza para esse lado. */
export const swap = (to: string, dir?: 'next' | 'prev') => { if (read() === to) return; swapping = true; turn = dir; location.replace('#' + to); };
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

/** O título do item tocado vira o título da tela dele, e o caminho inverso ao voltar. */
const seen = (el?: Element | null, partly = false): el is HTMLElement => {
  const r = el?.getBoundingClientRect();
  return !!r && r.height > 0 && (partly ? r.bottom > 0 && r.top < innerHeight : r.top >= 0 && r.bottom <= innerHeight);
};
const isFicha = (path: string) => path.startsWith('/ficha/');
const linkTitle = (path: string) =>
  [...document.querySelectorAll(`main a[href="#${CSS.escape(path)}"]`)].map((a) => (isFicha(path) ? a : a.querySelector('.main b, h2'))).find((el) => seen(el, isFicha(path)));
const pageTitle = (path: string) => {
  if (isFicha(path)) return document.querySelector<HTMLElement>('.ficha') ?? undefined;
  const h = document.querySelector('main .top h1'); return seen(h) ? h : undefined;
};
let named: HTMLElement | undefined, current: ViewTransition | undefined;
const name = (el?: HTMLElement, as = 'title') => {
  if (named) named.style.viewTransitionName = '';
  named = el;
  if (el) el.style.viewTransitionName = as;
};

export function useRoute() {
  const [path, set] = useState(read);
  useEffect(() => {
    settle('fwd');
    const pop = (e: PopStateEvent) => { native = !!(e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition; };
    const f = () => {
      const was = stack[pos];
      scrolls.set(pos, scrollY);
      const moved = mark(), move = moved === 'tab' && turn ? turn : moved;
      turn = undefined;
      const apply = () => {
        flushSync(() => set(read())); settle(move);
        document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
      };
      document.documentElement.dataset.move = move;
      if (document.startViewTransition && !native && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const item = move === 'back' ? was : read(), side = move === 'next' || move === 'prev', morph = move !== 'tab' && /^\/(plano|registro|ficha)\/[^/]+$/.test(item) && item !== '/plano/novo';
        const from = morph ? (side || move === 'back' ? pageTitle(item) : linkTitle(item)) : undefined;
        const as = isFicha(item) ? 'ficha' : 'title';
        name(from, as);
        const t = current = document.startViewTransition(() => {
          name(); apply();
          if (from) name(move === 'back' ? linkTitle(item) : pageTitle(item), as);
        });
        t.ready.catch(() => {}); // outra navegação começou antes desta terminar
        t.finished.finally(() => { if (current === t) name(); }).catch(() => {});
      }
      else apply();
      native = false;
    };
    addEventListener('popstate', pop); addEventListener('hashchange', f);
    if (read() !== path) f(); // o endereço mudou entre a primeira pintura e este ponto
    return () => { removeEventListener('popstate', pop); removeEventListener('hashchange', f); };
  }, []);
  return path;
}
