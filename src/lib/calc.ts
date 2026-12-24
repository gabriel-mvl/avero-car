import type { Data, Entry, Plan } from './types';
import { addDays, addMonths, daysBetween } from './dates';

export const SOON_KM = 1000;
export const SOON_DAYS = 30;
const DEFAULT_KM_DAY = 35;

export const byDateDesc = (a: Entry, b: Entry) =>
  b.date.localeCompare(a.date) || (b.km ?? 0) - (a.km ?? 0) || b.id.localeCompare(a.id);

export type Reading = { date: string; km: number; id: string };
export function readings(d: Data): Reading[] {
  const r: Reading[] = d.entries.filter((e) => e.km != null).map((e) => ({ date: e.date, km: e.km!, id: e.id }));
  if (d.car) r.push({ date: d.car.startDate, km: d.car.startKm, id: '' });
  return r.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)); // no mesmo dia vale a última anotada
}

/** Quilometragem atual: a leitura mais recente (não a maior, para um erro de digitação poder ser corrigido). */
export const currentReading = (d: Data): Reading => readings(d).at(-1) ?? { date: '1970-01-01', km: 0, id: '' };

/** Média de km por dia no último ano, ou um padrão enquanto não há pelo menos 14 dias de leituras. */
export function kmPerDay(d: Data, today: string): number {
  const r = readings(d).filter((x) => daysBetween(x.date, today) <= 365);
  if (r.length < 2) return DEFAULT_KM_DAY;
  const days = daysBetween(r[0].date, r.at(-1)!.date);
  const dist = r.at(-1)!.km - r[0].km;
  return days >= 14 && dist > 0 ? dist / days : DEFAULT_KM_DAY;
}

export type State = 'falta' | 'vencido' | 'perto' | 'ok';
export type Status = {
  plan: Plan; state: State;
  last?: { date?: string; km?: number };
  dueKm?: number; dueDate?: string;
  kmLeft?: number; daysLeft?: number;
  /** Dias estimados até vencer, já combinando km e data. */
  eta: number; etaDate?: string; by?: 'km' | 'data';
};

export function lastDone(p: Plan, entries: Entry[]) {
  const done = entries.filter((e) => e.planIds?.includes(p.id)).sort(byDateDesc)[0];
  const base = p.baseDate || p.baseKm != null ? { date: p.baseDate, km: p.baseKm } : undefined;
  if (!done) return base;
  if (base?.date && base.date > done.date) return base;
  return { date: done.date, km: done.km };
}

export function status(p: Plan, d: Data, today: string): Status {
  const none: Status = { plan: p, state: 'falta', eta: Infinity };
  const now = currentReading(d).km;
  let dueKm: number | undefined, dueDate: string | undefined, last: Status['last'];
  if (p.rule === 'data') {
    dueDate = p.dueDate;
  } else {
    last = lastDone(p, d.entries);
    if (last?.km != null && p.everyKm) dueKm = last.km + p.everyKm;
    if (last?.date && p.everyMonths) dueDate = addMonths(last.date, p.everyMonths);
  }
  if (dueKm == null && !dueDate) return { ...none, last };
  const kmLeft = dueKm != null ? dueKm - now : undefined;
  const daysLeft = dueDate ? daysBetween(today, dueDate) : undefined;
  const perDay = kmPerDay(d, today);
  const etaKm = kmLeft != null ? kmLeft / perDay : Infinity;
  const eta = Math.min(etaKm, daysLeft ?? Infinity);
  const by = etaKm <= (daysLeft ?? Infinity) ? 'km' : 'data';
  const late = (kmLeft != null && kmLeft <= 0) || (daysLeft != null && daysLeft < 0);
  const near = (kmLeft != null && kmLeft <= SOON_KM) || (daysLeft != null && daysLeft <= SOON_DAYS);
  return {
    plan: p, last, dueKm, dueDate, kmLeft, daysLeft, eta, by,
    etaDate: addDays(today, Math.max(0, Math.min(36500, Math.round(eta)))),
    state: late ? 'vencido' : near ? 'perto' : 'ok',
  };
}

export const allStatus = (d: Data, today: string) =>
  d.plans.map((p) => status(p, d, today)).sort((a, b) => a.eta - b.eta || a.plan.id.localeCompare(b.plan.id));

/** Consumo por abastecimento: de tanque cheio a tanque cheio, somando os parciais do caminho. */
export function consumption(entries: Entry[]) {
  const fuel = entries.filter((e) => e.type === 'combustivel' && e.km != null && e.liters)
    .sort((a, b) => a.km! - b.km!);
  const per = new Map<string, number>();
  let from: number | undefined, liters = 0, dist = 0, used = 0;
  for (const e of fuel) {
    if (from != null) liters += e.liters!;
    if (e.full) {
      if (from != null && e.km! > from && liters > 0) {
        per.set(e.id, (e.km! - from) / liters);
        dist += e.km! - from; used += liters;
      }
      from = e.km; liters = 0;
    }
  }
  return { per, average: used ? dist / used : undefined };
}

export function costs(d: Data, today: string) {
  const paid = d.entries.filter((e) => e.cost);
  const sum = (l: Entry[]) => l.reduce((s, e) => s + e.cost!, 0);
  const year = paid.filter((e) => e.date > addMonths(today, -12) && e.date <= today);
  const r = readings(d);
  const dist = r.length > 1 ? r.at(-1)!.km - r[0].km : 0;
  const tracked = r.length ? paid.filter((e) => e.date >= r[0].date) : [];
  return {
    month: sum(paid.filter((e) => e.date.slice(0, 7) === today.slice(0, 7))),
    year: sum(year),
    // IPVA e seguro distorcem períodos curtos, então só mostra depois de 90 dias.
    perKm: dist > 0 && daysBetween(r[0].date, r.at(-1)!.date) >= 90 ? sum(tracked) / dist : undefined,
  };
}

export const kindOf = (e: Entry) => (e.type === 'combustivel' ? 'Combustível' : e.type === 'servico' ? 'Manutenção' : 'Despesas');

/** Total gasto em cada um dos últimos 12 meses, do mais antigo ao atual. */
export function monthly(entries: Entry[], today: string) {
  return Array.from({ length: 12 }, (_, i) => {
    const month = addMonths(today.slice(0, 7) + '-01', i - 11).slice(0, 7);
    const list = entries.filter((e) => e.cost && e.date.startsWith(month)).sort(byDateDesc);
    return { month, list, total: list.reduce((s, e) => s + e.cost!, 0) };
  });
}

/** Quilometragem provável numa data passada, pelo ritmo de uso. Nunca negativa. */
export function estimateKm(d: Data, date: string, today: string) {
  const now = currentReading(d).km;
  return Math.max(0, Math.round((now - Math.max(0, daysBetween(date, today)) * kmPerDay(d, today)) / 100) * 100);
}
