import type { Data, Entry, Plan } from './types';
import { addDays, addMonths, daysBetween } from './dates';
import { fold } from './format';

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
  const tanks: { date: string; km: number; liters: number; fuel?: string; mixed?: boolean }[] = []; // fuel: o que estava no tanque; mixed: recebeu outro no caminho
  let from: number | undefined, fuelIn: string | undefined, mixed = false, liters = 0, dist = 0, used = 0;
  for (const e of fuel) {
    if (from != null) liters += e.liters!;
    if (!e.full && e.fuel !== fuelIn) mixed = true;
    if (e.full) {
      if (from != null && e.km! > from && liters > 0) {
        per.set(e.id, (e.km! - from) / liters);
        tanks.push({ date: e.date, km: e.km! - from, liters, fuel: fuelIn, mixed: mixed || undefined });
        dist += e.km! - from; used += liters;
      }
      from = e.km; fuelIn = e.fuel; liters = 0; mixed = false;
    }
  }
  return { per, tanks, average: used ? dist / used : undefined };
}

/** O último tanque medido e quanto ele fugiu da média dos anteriores com o mesmo combustível. */
export function lastTank(entries: Entry[]) {
  const { tanks } = consumption(entries), t = tanks.at(-1);
  if (!t) return undefined;
  const past = tanks.slice(0, -1).filter((x) => x.fuel === t.fuel), perLiter = t.km / t.liters;
  const average = past.length ? past.reduce((s, x) => s + x.km, 0) / past.reduce((s, x) => s + x.liters, 0) : undefined;
  return { ...t, perLiter, average, change: average ? perLiter / average - 1 : undefined };
}

/**
 * Quanto roda um tanque cheio e quanto ainda dá para rodar, na última leitura do painel.
 * Usa o último consumo medido com o combustível que está no tanque; GNV fica de fora porque o cilindro não é medido em litros.
 */
export function range(d: Data) {
  const cap = d.car?.tank;
  const fuel = d.entries.filter((e) => e.type === 'combustivel' && e.km != null && e.liters && e.fuel !== 'GNV').sort((a, b) => a.km! - b.km!);
  const i = fuel.map((e) => !!e.full).lastIndexOf(true);
  if (!cap || i < 0) return undefined;
  const { tanks } = consumption(fuel);
  const t = tanks.filter((x) => x.fuel === fuel[i].fuel).at(-1) ?? tanks.at(-1);
  if (!t) return undefined;
  const perLiter = t.km / t.liters;
  const now = currentReading(d);
  let left = cap, at = fuel[i].km!;
  for (const e of fuel.slice(i + 1)) {
    if (e.km! > now.km) break;
    left = Math.min(cap, Math.max(0, left - (e.km! - at) / perLiter) + e.liters!); at = e.km!;
  }
  left -= (now.km - at) / perLiter;
  // Zerado ou acima do tanque: faltou anotar um abastecimento ou a leitura foi corrigida. Melhor não chutar.
  const ok = left > 0 && now.km >= at;
  return { full: cap * perLiter, left: ok ? left * perLiter : undefined, date: now.date };
}

const RECENT = 3;
/** Consumo recente com um combustível: os últimos tanques medidos, sem os que misturaram outro. */
export function recent(entries: Entry[], fuel: string) {
  const l = consumption(entries).tanks.filter((t) => t.fuel === fuel && !t.mixed).slice(-RECENT);
  if (!l.length) return undefined;
  return { perLiter: l.reduce((s, t) => s + t.km, 0) / l.reduce((s, t) => s + t.liters, 0), tanks: l.length, date: l.at(-1)!.date };
}

/** Último preço por litro pago por um combustível. */
export function lastPrice(entries: Entry[], fuel: string) {
  const e = entries.filter((x) => x.type === 'combustivel' && x.fuel === fuel && x.cost && x.liters).sort(byDateDesc)[0];
  return e && e.cost! / e.liters!;
}

/** Regra de bolso: o etanol rende cerca de 70% da gasolina. Só entra quando falta medir um dos dois. */
export const RULE = 0.7;
export function ethanolOrGas(price: { e: number; g: number }, perLiter: { e?: number; g?: number }) {
  const { e, g } = perLiter, ratio = e && g ? e / g : RULE;
  const kmE = e ?? (g && g * RULE), kmG = g ?? (e && e / RULE);
  // Diferença relativa do custo por km: vale mesmo sem nenhum consumo medido.
  const diff = price.e / ratio / price.g - 1;
  return {
    best: Math.abs(diff) < 0.01 ? 'igual' as const : diff < 0 ? 'Etanol' as const : 'Gasolina' as const,
    ratio, limit: price.g * ratio, costE: kmE && price.e / kmE, costG: kmG && price.g / kmG,
  };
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

export const KINDS = ['Manutenção', 'Combustível', 'Pedágio', 'Outras despesas'] as const;
/** Despesas antigas descritas como "Pedágio..." também contam como pedágio. */
export const isToll = (e: Entry) => e.type === 'despesa' && (!!e.toll || fold(e.title ?? '').startsWith('pedagio'));
export const kindOf = (e: Entry): typeof KINDS[number] =>
  e.type === 'combustivel' ? 'Combustível' : e.type === 'servico' ? 'Manutenção' : isToll(e) ? 'Pedágio' : 'Outras despesas';

/** Quilometragem numa data, em linha reta entre as leituras vizinhas. Fora do período anotado, vale a leitura da ponta. */
function kmAt(r: Reading[], date: string) {
  const after = r.findIndex((x) => x.date > date);
  if (after === 0) return r[0].km;
  if (after < 0) return r.at(-1)?.km ?? 0;
  const a = r[after - 1], b = r[after];
  return a.km + (b.km - a.km) * daysBetween(a.date, date) / daysBetween(a.date, b.date);
}

/** Abaixo disso, o valor por km diz mais sobre a falta de leituras do que sobre o carro. */
export const MIN_KM = 50;

/** Resumo de gastos entre duas datas (a final não entra). */
export function report(d: Data, from: string, to: string) {
  const inside = (x: { date: string }) => x.date >= from && x.date < to;
  const sum = <T,>(l: T[], f: (x: T) => number) => l.reduce((s, x) => s + f(x), 0);
  const paid = d.entries.filter((e) => e.cost && inside(e));
  const r = readings(d);
  const dist = Math.max(0, Math.round(kmAt(r, to) - kmAt(r, from)));
  const total = sum(paid, (e) => e.cost!);
  const fuel = sum(paid.filter((e) => e.type === 'combustivel'), (e) => e.cost!);
  // Cada tanque conta no mês em que foi completado de novo, com todos os litros e km que rendeu.
  const tanks = consumption(d.entries).tanks.filter(inside);
  return {
    total, dist,
    kinds: KINDS.map((k) => [k, sum(paid.filter((e) => kindOf(e) === k), (e) => e.cost!)] as const),
    perKm: total && dist >= MIN_KM ? total / dist : undefined,
    kmPerLiter: tanks.length ? sum(tanks, (t) => t.km) / sum(tanks, (t) => t.liters) : undefined,
    fuelPerKm: fuel && dist >= MIN_KM ? fuel / dist : undefined,
  };
}
export type Report = ReturnType<typeof report>;

/** Meses de um ano com gasto ou km rodado, do mais recente ao mais antigo. */
export const yearReport = (d: Data, year: string) =>
  Array.from({ length: 12 }, (_, i) => `${year}-${String(12 - i).padStart(2, '0')}-01`)
    .map((month) => ({ month, ...report(d, month, addMonths(month, 1)) })).filter((m) => m.total || m.dist);

/** Planilha que o Excel e o Google Planilhas em português abrem direto. */
export function reportCsv(months: ({ month: string } & Report)[], all: Report) {
  const n = (x?: number) => (x == null ? '' : x.toFixed(2).replace('.', ','));
  const line = (label: string, m: Report) => [label, m.dist, ...m.kinds.map(([, v]) => n(v)), n(m.total), n(m.perKm), n(m.kmPerLiter), n(m.fuelPerKm)];
  return '\ufeff' + [
    ['Mês', 'Km rodados', ...KINDS, 'Total (R$)', 'Total por km (R$)', 'Consumo (km/l)', 'Combustível por km (R$)'],
    ...[...months].reverse().map((m) => line(`${m.month.slice(5, 7)}/${m.month.slice(0, 4)}`, m)), line('Total', all),
  ].map((l) => l.join(';')).join('\r\n') + '\r\n';
}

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
