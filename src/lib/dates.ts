// Datas são sempre "AAAA-MM-DD" locais, para não escorregar um dia por fuso.
export const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => toISO(new Date());
export const fromISO = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

const utc = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 864e5);

export function addDays(s: string, n: number) { const d = fromISO(s); d.setDate(d.getDate() + n); return toISO(d); }
export function addMonths(s: string, n: number) {
  const d = fromISO(s); const day = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return toISO(d);
}

const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', o);
const full = f({ day: 'numeric', month: 'long', year: 'numeric' });
const dm = f({ day: 'numeric', month: 'short' });
const sm = f({ month: 'short', year: 'numeric' });
const my = f({ month: 'long', year: 'numeric' });
export const longDate = (s: string) => full.format(fromISO(s));
export const shortDate = (s: string) => dm.format(fromISO(s)).replace('.', '').replace(' de ', ' ');
const mo = f({ month: 'short' });
export const mon = (s: string) => mo.format(fromISO(s)).replace('.', '');
export const monthName = (s: string) => f({ month: 'long' }).format(fromISO(s));
export const shortMonth = (s: string) => sm.format(fromISO(s)).replace('.', '').replace(' de ', ' ');
export const monthYear = (s: string) => my.format(fromISO(s));

export function ago(s: string, now = today()) {
  const d = daysBetween(s, now);
  if (d <= 0) return 'hoje';
  if (d === 1) return 'ontem';
  if (d < 45) return `há ${d} dias`;
  const m = Math.round(d / 30.4);
  if (m < 24) return `há ${m} meses`;
  return `há ${Math.floor(d / 365)} anos`;
}
export function span(days: number) {
  if (days === 1) return '1 dia';
  if (days <= 60) return `${days} dias`;
  const m = Math.round(days / 30.4);
  return m < 24 ? `${m} meses` : `${Math.floor(days / 365)} anos`;
}
