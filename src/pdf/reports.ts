import type { Data } from '../lib/types';
import { KINDS, allStatus, byDateDesc, consumption, currentReading, report, yearReport, type State } from '../lib/calc';
import { longDate, mon, monthName, monthYear } from '../lib/dates';
import { brl, dec1, dec2, int, km, showPlate } from '../lib/format';
import { partList, partOf } from '../lib/parts';
import { servicesIn, startOf, type Period } from '../lib/services';
import { C, Sheet, type Cell, type Fonts, type Row } from './sheet';

const NONE = '–';
const br = (s: string) => s.split('-').reverse().join('/');
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const sum = <T,>(l: T[], f: (x: T) => number) => l.reduce((s, x) => s + f(x), 0);
const plural = (n: number, one: string, many: string) => `${int(n)} ${n === 1 ? one : many}`;
const every = (k?: number, m?: number) => [k && km(k), m && (m % 12 ? plural(m, 'mês', 'meses') : plural(m / 12, 'ano', 'anos'))].filter(Boolean).join(' ou ');
const header = (d: Data, plate: boolean) => ({ car: d.car!.name, detail: d.car!.year, plate: plate && d.car!.plate ? showPlate(d.car!.plate) : undefined });

const states: Record<State, [string, typeof C.ink]> = { vencido: ['Vencido', C.late], perto: ['Vence em breve', C.warn], ok: ['Em dia', C.accent], falta: ['Sem registro', C.muted] };

export function maintenancePdf(d: Data, o: { period: Period; values: boolean; plate: boolean; now: string }, fonts: Fonts) {
  const list = servicesIn(d, o.period, o.now), total = sum(list, (e) => e.cost ?? 0);
  const items = allStatus(d, o.now).filter((s) => partOf(s.plan) !== 'documentos');
  const s = new Sheet(fonts, { title: 'Relatório de manutenção', ...header(d, o.plate), issued: br(o.now),
    period: o.period === 'ano' ? `Serviços de ${o.now.slice(0, 4)}` : o.period === '12m' ? `Serviços de ${br(startOf('12m', o.now))} a ${br(o.now)}` : 'Histórico completo de serviços' });
  const m: [string, string][] = [['Quilometragem atual', km(currentReading(d).km)], ['Serviços no período', int(list.length)], ['Último serviço', list[0] ? br(list[0].date) : NONE]];
  if (o.values) m.push(['Total no período', brl(total)]);
  s.metrics(m, m.length);

  if (items.length) {
    const count = (k: State, one: string, many = one) => { const n = items.filter((i) => i.state === k).length; return n ? plural(n, one, many) : ''; };
    s.heading('Situação dos itens', [count('vencido', 'vencido', 'vencidos'), count('perto', 'vence em breve', 'vencem em breve'), count('ok', 'em dia'), count('falta', 'sem registro')].filter(Boolean).join(', '));
    const rows: Row[] = [];
    for (const p of partList) {
      const l = items.filter((i) => i.state !== 'falta' && partOf(i.plan) === p.id);
      if (!l.length) continue;
      rows.push({ group: p.name });
      for (const i of l) {
        const [word, color] = states[i.state], rep = every(i.plan.everyKm, i.plan.everyMonths);
        const next = [i.dueKm != null && km(i.dueKm), i.dueDate && br(i.dueDate)].filter(Boolean);
        rows.push({ cells: [
          { t: i.plan.name, sub: rep ? `A cada ${rep}` : undefined },
          i.last?.date ? { t: br(i.last.date), sub: i.last.km != null ? km(i.last.km) : undefined } : i.last?.km != null ? km(i.last.km) : NONE,
          next.length ? { t: next.join(' ou '), sub: i.by === 'km' && i.state !== 'vencido' ? `Previsão: ${monthYear(i.etaDate!)}` : undefined } : NONE,
          { t: word, color, dot: color, bold: i.state === 'vencido' || i.state === 'perto' }] });
      }
    }
    if (rows.length) s.table([{ title: 'Item', w: 68 }, { title: 'Última vez', w: 32 }, { title: 'Próxima', w: 47 }, { title: 'Situação', w: 31 }], rows);
    const blank = items.filter((i) => i.state === 'falta').map((i) => i.plan.name);
    if (blank.length) { if (!rows.length) s.y -= 4; s.note(`Sem registro da última vez: ${blank.join(', ')}.`); }
  }

  if (!list.length) { s.heading('Serviços realizados', undefined, 16); s.y -= 4; s.note('Nenhum serviço anotado neste período.'); }
  else {
    const rows: Row[] = [];
    for (const y of [...new Set(list.map((e) => e.date.slice(0, 4)))]) {
      const l = list.filter((e) => e.date.startsWith(y)), t = sum(l, (e) => e.cost ?? 0);
      rows.push({ group: y, end: o.values && t ? brl(t) : undefined });
      for (const e of l) {
        const done = (e.planIds ?? []).map((i) => d.plans.find((p) => p.id === i)?.name).filter(Boolean).join(', ');
        const cells: Cell[] = [br(e.date), e.km != null ? int(e.km) : NONE,
          { t: e.title || done || 'Serviço', sub: [e.title && done && `Itens: ${done}`, e.notes].filter(Boolean).join('. ') || undefined }, e.place || NONE];
        rows.push({ cells: o.values ? [...cells, e.cost ? brl(e.cost) : NONE] : cells });
      }
    }
    if (o.values && total) rows.push({ total: ['Total', '', '', '', brl(total)] });
    s.table([{ title: 'Data', w: 22 }, { title: 'Km', w: 18, right: true }, { title: 'Serviço', w: o.values ? 70 : 88 }, { title: 'Local', w: o.values ? 42 : 50 }, ...(o.values ? [{ title: 'Valor', w: 26, right: true }] : [])], rows, { heading: ['Serviços realizados', plural(list.length, 'serviço', 'serviços')], whole: list.length <= 8 });
  }
  s.note('Relatório feito a partir das anotações do proprietário no Avero. As previsões usam o ritmo de uso do carro no último ano.');
  return s.finish();
}

export function expensesPdf(d: Data, year: number, now: string, fonts: Fonts) {
  const y = String(year), all = report(d, `${y}-01-01`, `${year + 1}-01-01`), months = yearReport(d, y).reverse();
  const { per } = consumption(d.entries);
  const fuel = d.entries.filter((e) => e.type === 'combustivel' && e.date.startsWith(y)).sort(byDateDesc).reverse();
  const partial = now.startsWith(y);
  const s = new Sheet(fonts, { title: 'Gastos e consumo', ...header(d, true), issued: br(now), period: partial ? `1º de janeiro a ${longDate(now)}` : `Janeiro a dezembro de ${y}` });
  const or = (v: number | undefined, f: (n: number) => string) => (v ? f(v) : 'Sem dados');
  const spent = sum(fuel, (e) => e.cost ?? 0);
  s.metrics([['Total gasto', brl(all.total)], ['Distância rodada', or(all.dist, km)], ['Gasto total por km', or(all.perKm, brl)],
    ['Consumo médio', or(all.kmPerLiter, (n) => `${dec1(n)} km/l`)], ['Gasto com combustível', or(spent, brl)], ['Combustível por km', or(all.fuelPerKm, brl)]], 3);

  if (all.total > 0) {
    s.heading('Gastos por mês', undefined, 56);
    s.bars(Array.from({ length: 12 }, (_, i) => { const k = `${y}-${String(i + 1).padStart(2, '0')}-01`; return { label: mon(k), v: months.find((m) => m.month === k)?.total ?? 0 }; }), (n) => `R$ ${int(n)}`);
    const kinds = all.kinds.filter(([, v]) => v > 0);
    s.heading('Para onde foi o dinheiro', undefined, 12 + kinds.length * 7.5);
    s.shares(kinds.map(([k, v]) => [k, v] as [string, number]).sort((a, b) => b[1] - a[1]), all.total, brl);
  }

  const pts = fuel.filter((e) => per.has(e.id));
  if (pts.length > 1 && all.kmPerLiter) {
    s.heading('Consumo por tanque', 'Em km por litro', 52);
    s.line(pts.map((e) => ({ label: br(e.date).slice(0, 5), v: per.get(e.id)! })), all.kmPerLiter, dec1, `Linha tracejada: média de ${dec1(all.kmPerLiter)} km/l.`);
  }

  if (months.length) {
    const v = (n?: number) => (n ? dec2(n) : NONE);
    const cells = (label: string, r: typeof all) => [label, r.dist ? int(r.dist) : NONE, ...r.kinds.map(([, x]) => v(x)), { t: v(r.total), bold: true }, v(r.perKm), r.kmPerLiter ? dec1(r.kmPerLiter) : NONE];
    s.table([{ title: 'Mês', w: 24 }, { title: 'Km', w: 15, right: true }, ...KINDS.map((k) => ({ title: k === 'Outras despesas' ? 'Outras' : k, w: 22, right: true })), { title: 'Total', w: 23, right: true }, { title: 'Por km', w: 14, right: true }, { title: 'Km/l', w: 14, right: true }],
      [...months.map((m) => ({ cells: cells(cap(monthName(m.month)), m) })), { total: cells('Total', all) }], { heading: ['Mês a mês', 'Valores em reais'], whole: true });
  }

  const tanks = consumption(d.entries).tanks.filter((t) => t.date.startsWith(y));
  const names = [...new Set(fuel.map((e) => e.fuel).filter((f) => !!f))] as string[];
  if (names.length > 1) {
    const rows = names.map((n) => {
      const l = fuel.filter((e) => e.fuel === n), paid = l.filter((e) => e.cost && e.liters), t = tanks.filter((x) => x.fuel === n), u = n === 'GNV' ? 'm³' : 'l';
      const price = paid.length ? sum(paid, (e) => e.cost!) / sum(paid, (e) => e.liters!) : undefined;
      const kml = t.length ? sum(t, (x) => x.km) / sum(t, (x) => x.liters) : undefined;
      return { cells: [n, int(l.length), `${dec1(sum(l, (e) => e.liters ?? 0))} ${u}`, price ? `${brl(price)}/${u}` : NONE, kml ? `${dec1(kml)} km/${u}` : NONE, price && kml ? brl(price / kml) : NONE] };
    });
    s.table([{ title: 'Combustível', w: 40 }, { title: 'Abastecimentos', w: 30, right: true }, { title: 'Volume', w: 27, right: true }, { title: 'Preço médio', w: 29, right: true }, { title: 'Consumo', w: 26, right: true }, { title: 'Custo por km', w: 26, right: true }], rows, { heading: ['Comparação entre combustíveis'], whole: true });
  }

  if (fuel.length) {
    const liters = sum(fuel, (e) => e.liters ?? 0);
    s.heading('Abastecimentos', plural(fuel.length, 'abastecimento', 'abastecimentos'));
    s.table([{ title: 'Data', w: 23 }, { title: 'Km', w: 18, right: true }, { title: 'Combustível', w: 32 }, { title: 'Posto', w: 36 }, { title: 'Litros', w: 20, right: true }, { title: 'R$/l', w: 14, right: true }, { title: 'Valor', w: 21, right: true }, { title: 'Km/l', w: 14, right: true }],
      [...fuel.map((e) => ({ cells: [br(e.date), e.km != null ? int(e.km) : NONE, [e.fuel || NONE, !e.full && 'parcial'].filter(Boolean).join(', '), e.place || NONE, e.liters ? dec2(e.liters) : NONE, e.cost && e.liters ? dec2(e.cost / e.liters) : NONE, e.cost ? dec2(e.cost) : NONE, per.has(e.id) ? dec1(per.get(e.id)!) : NONE] })),
        { total: ['Total', '', '', '', fuel.some((e) => e.fuel === 'GNV') ? '' : dec2(liters), '', dec2(spent), all.kmPerLiter ? dec1(all.kmPerLiter) : NONE] }]);
  }
  s.note('Como foi calculado: a distância é estimada entre as leituras do painel e contada até a última. O consumo é medido de tanque cheio a tanque cheio, no mês em que o tanque foi completado. Os valores por km dividem o que foi pago pela distância rodada no período.');
  return s.finish();
}
