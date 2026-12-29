const n0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const n1 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const n2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export const int = (n: number) => n0.format(n);
export const dec1 = (n: number) => n1.format(n);
export const dec2 = (n: number) => n2.format(n);
export const km = (n: number) => `${n0.format(n)}\u00a0km`;
/** Estimativas de distância: de 10 em 10, para não parecer exato. */
export const about = (n: number) => km(Math.round(n / 10) * 10);
export const brl = (n: number) => money.format(n);

/** Lê número digitado no Brasil: "1.234,56", "1234,5", "84.320", "5.89". */
export function parseNum(s: string): number | undefined {
  let t = s.replace(/[^\d.,-]/g, '');
  if (!t) return undefined;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

/** Preço por litro: "5,89" ou só os dígitos da bomba, "589" e "5899". */
export function parsePrice(s: string): number | undefined {
  const t = s.trim(), n = /^\d{3,4}$/.test(t) ? Number(t) / 10 ** (t.length - 1) : parseNum(t);
  return n && n > 0 && n < 100 ? n : undefined;
}

export const digits = (s: string): number | undefined => {
  const d = s.replace(/\D/g, '');
  return d ? Number(d) : undefined;
};

export function normPlate(s: string) { return s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7); }
export const isOldPlate = (p: string) => /^[A-Z]{3}\d{4}$/.test(p);
export const showPlate = (p: string) => (isOldPlate(p) ? `${p.slice(0, 3)}-${p.slice(3)}` : p);

/** Para busca: sem acento e em minúsculas. */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
