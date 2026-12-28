import texto from './archivo-texto.ttf?url';
import forte from './archivo-forte.ttf?url';
import titulo from './archivo-titulo.ttf?url';
import type { Fonts } from './sheet';
export { expensesPdf, maintenancePdf } from './reports';

let ready: Promise<Fonts> | undefined;
/** As fontes já ficam guardadas com o app, então funciona sem internet. */
export const fonts = () => (ready ??= Promise.all([texto, forte, titulo].map(async (u) => {
  const r = await fetch(u); if (!r.ok) throw new Error('fonte'); return r.arrayBuffer();
})).then(([a, b, c]) => ({ texto: a, forte: b, titulo: c })).catch((e) => { ready = undefined; throw e; }));
