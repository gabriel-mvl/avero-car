/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { addMonths, daysBetween } from '../src/lib/dates';
import { parseNum, parsePrice, showPlate } from '../src/lib/format';
import { allStatus, consumption, costs, estimateKm, monthly, range, report, reportCsv, yearReport, currentReading, kmPerDay, status } from '../src/lib/calc';
import { ethanolOrGas, lastPrice, lastTank, recent } from '../src/lib/calc';
import { partOf, partsOf } from '../src/lib/parts';
import { newSeeds, seedPlans } from '../src/lib/seeds';
import { readFileSync } from 'node:fs';
import { expensesPdf, maintenancePdf } from '../src/pdf/reports';
import { clean } from '../src/pdf/sheet';
import { servicesIn } from '../src/lib/services';
import type { Data, Entry, Plan } from '../src/lib/types';

const car = { name: 'Onix', plate: 'ABC1D23', startKm: 80000, startDate: '2026-01-01' };
const mk = (entries: Entry[] = [], plans: Plan[] = []): Data => ({ car, plans, entries, facts: [] });
const oil: Plan = { id: 'o', name: 'Óleo', rule: 'uso', everyKm: 10000, everyMonths: 12, baseKm: 75000, baseDate: '2025-11-01' };

describe('números e datas', () => {
  it('lê formatos brasileiros', () => {
    expect(parseNum('1.234,56')).toBe(1234.56);
    expect(parseNum('84.320')).toBe(84320);
    expect(parseNum('5.89')).toBe(5.89);
    expect(parseNum('R$ 200')).toBe(200);
    expect(parseNum('')).toBeUndefined();
  });
  it('soma meses sem estourar o fim do mês', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
  });
  it('mostra a placa antiga com hífen', () => {
    expect(showPlate('ABC1234')).toBe('ABC-1234');
    expect(showPlate('ABC1D23')).toBe('ABC1D23');
  });
});

describe('plano', () => {
  it('vence pelo que chegar primeiro', () => {
    const d = mk([{ id: '1', type: 'km', date: '2026-04-11', km: 84000 }], [oil]);
    expect(kmPerDay(d, '2026-04-11')).toBe(40);
    const s = status(oil, d, '2026-04-11');
    expect(s).toMatchObject({ dueKm: 85000, kmLeft: 1000, by: 'km', state: 'perto', eta: 25, etaDate: '2026-05-06' });
  });
  it('fica vencido por km ou por data', () => {
    expect(status(oil, mk([{ id: '1', type: 'km', date: '2026-04-11', km: 85000 }]), '2026-04-11').state).toBe('vencido');
    expect(status(oil, mk(), '2026-11-02').state).toBe('vencido');
    expect(status(oil, mk(), '2026-11-01').state).toBe('perto');
  });
  it('o serviço registrado reinicia a contagem, e apagar desfaz', () => {
    const e: Entry = { id: '1', type: 'servico', date: '2026-02-01', km: 81000, planIds: ['o'] };
    expect(status(oil, mk([e]), '2026-02-01').dueKm).toBe(91000);
    expect(status(oil, mk([]), '2026-02-01').dueKm).toBe(85000);
  });
  it('sem base pede informação e vai para o fim', () => {
    const blank: Plan = { id: 'x', name: 'Velas', rule: 'uso', everyKm: 40000 };
    const l = allStatus(mk([], [blank, oil]), '2026-01-01');
    expect(l.map((s) => s.state)).toEqual(['ok', 'falta']);
  });
});

describe('uso', () => {
  it('a leitura atual é a mais recente', () => {
    const d = mk([{ id: '1', type: 'km', date: '2026-02-01', km: 81000 }, { id: '2', type: 'servico', date: '2026-01-10', km: 80200 }]);
    expect(currentReading(d).km).toBe(81000);
  });
  it('calcula consumo de cheio a cheio com parcial no meio', () => {
    const f = (id: string, km: number, liters: number, full: boolean): Entry => ({ id, type: 'combustivel', date: '2026-01-01', km, liters, full });
    const c = consumption([f('a', 1000, 40, true), f('b', 1200, 10, false), f('c', 1500, 40, true), f('d', 1900, 40, true)]);
    expect(c.per.get('a')).toBeUndefined();
    expect(c.per.get('b')).toBeUndefined();
    expect(c.per.get('c')).toBe(10);
    expect(c.average).toBe(10);
  });
  it('soma custos do mês, do ano e por km', () => {
    const d = mk([
      { id: '1', type: 'despesa', date: '2026-06-02', cost: 100 },
      { id: '2', type: 'servico', date: '2026-05-02', cost: 400, km: 81000 },
      { id: '3', type: 'despesa', date: '2025-01-02', cost: 999 },
    ]);
    expect(costs(d, '2026-06-20')).toEqual({ month: 100, year: 500, perKm: 0.5 });
  });
});

describe('gráficos e estimativas', () => {
  it('monta 12 meses terminando no atual, mesmo em dia 31', () => {
    const m = monthly([{ id: '1', type: 'despesa', date: '2026-02-10', cost: 50 }, { id: '2', type: 'despesa', date: '2025-12-31', cost: 9 }], '2026-12-31');
    expect(m).toHaveLength(12);
    expect(m[0].month).toBe('2026-01');
    expect(m[1]).toMatchObject({ month: '2026-02', total: 50 });
    expect(m.reduce((s, x) => s + x.total, 0)).toBe(50);
  });
  it('estima a km de uma data passada', () => {
    expect(estimateKm(mk(), '2025-12-22', '2026-01-01')).toBe(79700);
    expect(estimateKm(mk(), '2000-01-01', '2026-01-01')).toBe(0);
  });
});

describe('relatório de gastos', () => {
  const fill = (id: string, date: string, km: number, liters: number, cost?: number, full = true): Entry => ({ id, type: 'combustivel', date, km, liters, cost, full });
  const d = mk([
    fill('1', '2026-01-11', 80400, 40, 240), fill('2', '2026-01-21', 80800, 20, 120, false), fill('3', '2026-01-31', 81200, 60, 360),
    { id: '4', type: 'despesa', date: '2026-01-15', cost: 14.5, toll: true },
    { id: '5', type: 'despesa', date: '2026-01-16', cost: 5.5, title: 'Pedágio ponte' },
    { id: '6', type: 'despesa', date: '2026-01-17', cost: 60, title: 'Lavagem' },
    { id: '7', type: 'km', date: '2026-02-10', km: 81600 },
    { id: '8', type: 'servico', date: '2026-02-05', cost: 200, title: 'Freio' },
  ]);
  it('separa pedágio e calcula os valores por km', () => {
    const r = report(d, '2026-01-01', '2026-02-01');
    expect(Object.fromEntries(r.kinds)).toEqual({ 'Manutenção': 0, 'Combustível': 720, 'Pedágio': 20, 'Outras despesas': 60 });
    expect(r).toMatchObject({ total: 800, dist: 1240 }); // 1.200 até 31/01 e 40 do dia seguinte, estimados
    expect(r.perKm).toBeCloseTo(800 / 1240);
    expect(r.kmPerLiter).toBe(10); // 800 km com 20 + 60 litros
    expect(r.fuelPerKm).toBeCloseTo(720 / 1240);
    expect(r.fuelPerKm!).toBeLessThan(r.perKm!);
  });
  it('a soma dos meses fecha com o ano', () => {
    const ms = yearReport(d, '2026'), y = report(d, '2026-01-01', '2027-01-01');
    expect(ms.map((m) => m.month)).toEqual(['2026-02-01', '2026-01-01']);
    expect(ms.reduce((s, m) => s + m.dist, 0)).toBe(y.dist);
    expect(y).toMatchObject({ total: 1000, dist: 1600 });
  });
  it('não inventa valor quando falta dado', () => {
    expect(report(d, '2026-02-01', '2026-03-01').kmPerLiter).toBeUndefined();
    const semPreco = mk([fill('1', '2026-01-11', 80400, 40), fill('2', '2026-01-21', 80800, 40)]);
    expect(report(semPreco, '2026-01-01', '2026-02-01')).toMatchObject({ kmPerLiter: 10, fuelPerKm: undefined, perKm: undefined });
  });
  it('gera planilha em formato brasileiro', () => {
    const l = reportCsv(yearReport(d, '2026'), report(d, '2026-01-01', '2027-01-01')).trim().split('\r\n');
    expect(l).toHaveLength(4);
    expect(l[1]).toBe('01/2026;1240;0,00;720,00;20,00;60,00;800,00;0,65;10,00;0,58');
  });
});

describe('autonomia do tanque', () => {
  const fill = (id: string, km: number, liters: number, full = true, fuel = 'Gasolina'): Entry => ({ id, type: 'combustivel', date: '2026-02-01', km, liters, full, fuel });
  const at = (km: number): Entry => ({ id: '9', type: 'km', date: '2026-02-20', km });
  const mkT = (entries: Entry[], tank: number | undefined = 44): Data => ({ ...mk(entries), car: { ...car, tank } });
  const base = [fill('1', 80400, 40), fill('2', 80800, 40)]; // 10 km/l
  it('desconta o que já rodou desde o tanque cheio', () => {
    expect(range(mkT([...base, at(80900)]))).toMatchObject({ full: 440, left: 340 });
    expect(range(mkT(base))!.left).toBe(440);
  });
  it('soma os parciais sem passar do tanque', () => {
    expect(range(mkT([...base, fill('3', 81000, 10, false), at(81050)]))!.left).toBeCloseTo(290);
    expect(range(mkT([...base, fill('3', 80850, 30, false), at(80850)]))!.left).toBe(440);
  });
  it('usa o consumo do combustível que está no tanque', () => {
    const flex = [fill('1', 80400, 40, true, 'Etanol'), fill('2', 80680, 40), fill('3', 81080, 40, true, 'Etanol')]; // etanol 7, gasolina 10
    expect(range(mkT([...flex, at(81080)]))!.full).toBeCloseTo(308);
  });
  it('recalcula a cada tanque completo', () => {
    const three = [...base, fill('3', 81280, 40)]; // o último fez 12 km/l
    expect(range(mkT(three))!.full).toBeCloseTo(528);
    const t = lastTank(three)!;
    expect(t).toMatchObject({ perLiter: 12, average: 10 }); expect(t.change).toBeCloseTo(0.2);
    expect(range(mkT([...three, fill('4', 81500, 10, false)]))!.full).toBeCloseTo(528); // parcial não muda
    expect(lastTank(base)!.average).toBeUndefined();
    expect(lastTank([base[0]])).toBeUndefined();
  });
  it('não chuta sem dados suficientes', () => {
    expect(range({ ...mk(base) })).toBeUndefined();
    expect(range(mkT([base[0]]))).toBeUndefined();
    expect(range(mkT([...base, at(82000)]))!.left).toBeUndefined();
  });
});

describe('etanol ou gasolina', () => {
  const fill = (id: string, km: number, liters: number, fuel: string, full = true): Entry => ({ id, type: 'combustivel', date: `2026-02-${id.padStart(2, '0')}`, km, liters, full, fuel, cost: liters * 5 });
  it('usa os três últimos tanques de cada um e ignora misturas', () => {
    const l = [fill('1', 80000, 40, 'Gasolina'), fill('2', 80200, 40, 'Gasolina'), fill('3', 80600, 40, 'Gasolina'), fill('4', 81000, 40, 'Gasolina'), fill('5', 81400, 40, 'Etanol'),
      fill('6', 81680, 40, 'Etanol'), fill('7', 81800, 20, 'Gasolina', false), fill('8', 82080, 20, 'Etanol')];
    expect(recent(l, 'Gasolina')).toMatchObject({ perLiter: 10, tanks: 3 }); // o primeiro, de 5 km/l, já ficou para trás
    expect(recent(l, 'Etanol')).toMatchObject({ perLiter: 7, tanks: 1 });
    expect(recent(l, 'Diesel')).toBeUndefined(); expect(lastPrice(l, 'Etanol')).toBe(5);
  });
  it('decide pelo custo por km', () => {
    expect(ethanolOrGas({ e: 4, g: 6 }, { e: 7.5, g: 10 })).toMatchObject({ best: 'Etanol', limit: 4.5, costG: 0.6 });
    expect(ethanolOrGas({ e: 4.4, g: 6 }, { e: 7, g: 10 }).best).toBe('Gasolina');
    expect(ethanolOrGas({ e: 4.21, g: 6 }, { e: 7, g: 10 }).best).toBe('igual');
  });
  it('sem histórico, vale a regra dos 70%', () => {
    const r = ethanolOrGas({ e: 4, g: 6 }, {}); expect(r.best).toBe('Etanol'); expect(r.costE).toBeUndefined();
    expect(ethanolOrGas({ e: 4, g: 6 }, { g: 10 }).costE).toBeCloseTo(4 / 7);
    expect(ethanolOrGas({ e: 4, g: 6 }, { e: 7 }).costG).toBeCloseTo(0.6);
  });
  it('lê o preço da bomba', () => { expect(['5,89', '589', '5899', '5.89', '0', 'x', '6'].map(parsePrice)).toEqual([5.89, 5.89, 5.899, 5.89, undefined, undefined, 6]); });
});

describe('partes do carro', () => {
  const of = (name: string, rule: Plan['rule'] = 'uso') => partOf({ name, rule });
  it('separa os itens iniciais', () => {
    const g: Record<string, string[]> = {};
    for (const p of seedPlans()) (g[partOf(p)] ??= []).push(p.name);
    expect(g).toEqual({
      motor: ['Óleo e filtro do motor', 'Filtro de ar do motor', 'Correia dentada', 'Líquido de arrefecimento', 'Velas de ignição'],
      cabine: ['Filtro de cabine'], rodas: ['Rodízio de pneus', 'Alinhamento e balanceamento'],
      freios: ['Pastilhas de freio', 'Fluido de freio'], eletrica: ['Bateria'], documentos: ['IPVA', 'Licenciamento', 'Seguro', 'CNH'],
    });
  });
  it('leva a correia dentada uma vez a quem já tinha o carro', () => {
    const names = (plans: Plan[], seeds?: number) => newSeeds({ car: { ...car, seeds }, plans }).map((p) => p.name);
    const own = (name: string): Plan => ({ ...oil, name });
    expect(names([oil])).toEqual(['Correia dentada']);
    expect(names([own('Correia do alternador')])).toEqual(['Correia dentada']);
    expect(names([own('Kit correia dentada')])).toEqual([]);
    expect(names([oil], 2)).toEqual([]);
  });
  it('conta de 0 km uma correia nunca trocada', () => {
    const belt: Plan = { ...oil, name: 'Correia dentada', everyKm: 60000, everyMonths: 48, baseKm: 0, baseDate: '2023-01-01' };
    expect(status(belt, mk([], [belt]), '2026-01-01')).toMatchObject({ state: 'vencido', dueKm: 60000 });
  });
  it('reconhece nomes livres e respeita a escolha', () => {
    expect([of('Correia dentada'), of('Óleo do câmbio'), of('Motor de arranque'), of('Discos de freio'), of('Revisão geral'), of('Garantia', 'data')])
      .toEqual(['motor', 'transmissao', 'eletrica', 'freios', 'outros', 'documentos']);
    expect(partOf({ name: 'Óleo', rule: 'uso', part: 'outros' })).toBe('outros');
  });
  it('liga serviços às partes', () => {
    const e = { id: '1', type: 'servico' as const, date: '2026-01-01' };
    expect(partsOf({ ...e, title: 'Amortecedores dianteiros' }, [])).toEqual(['rodas']);
    expect(partsOf({ ...e, planIds: ['o'] }, [oil])).toEqual(['motor']);
    expect(partsOf({ ...e, type: 'despesa', title: 'Lavagem' }, [])).toEqual([]);
  });
});

describe('relatórios em PDF', () => {
  const file = (n: string) => { const b = readFileSync(`src/pdf/archivo-${n}.ttf`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer; };
  const fonts = { texto: file('texto'), forte: file('forte'), titulo: file('titulo') };
  const pages = (b: ArrayBuffer) => { const s = Buffer.from(b).toString('latin1'); expect(s.startsWith('%PDF')).toBe(true); return s.match(/\/Type \/Page\b/g)!.length; };
  const many: Entry[] = Array.from({ length: 80 }, (_, i) => ({ id: `s${i}`, type: 'servico', date: `20${20 + (i % 7)}-0${1 + (i % 9)}-10`, km: 80000 + i, cost: 100, title: `Serviço ${i} 🚗`, notes: 'Peça original. '.repeat(i % 12), place: 'Oficina' }));
  it('gera com muito, pouco ou nenhum dado', () => {
    const o = { period: 'tudo' as const, values: true, plate: true, now: '2026-12-28' };
    expect(pages(maintenancePdf(mk(), o, fonts))).toBe(1);
    expect(pages(maintenancePdf(mk(many, [oil, ...seedPlans()]), o, fonts))).toBeGreaterThan(3);
    expect(pages(maintenancePdf(mk(many), { ...o, values: false, plate: false, period: 'ano' }, fonts))).toBeGreaterThan(0);
    expect(pages(expensesPdf(mk(), 2026, '2026-12-28', fonts))).toBe(1);
    expect(pages(expensesPdf(mk(many), 2025, '2026-12-28', fonts))).toBeGreaterThan(0);
  });
  it('compara combustíveis num carro flex', () => {
    const fill = (i: number): Entry => ({ id: `f${i}`, type: 'combustivel', date: `2026-0${1 + (i % 9)}-05`, km: 81000 + i * 400, cost: 200, liters: 40, full: i % 4 !== 3, fuel: ['Etanol', 'Gasolina', 'GNV'][i % 3] });
    expect(pages(expensesPdf(mk(Array.from({ length: 9 }, (_, i) => fill(i))), 2026, '2026-12-28', fonts))).toBeGreaterThan(1);
  });
  it('recorta os serviços pelo período', () => {
    const e = (date: string): Entry => ({ id: date, type: 'servico', date });
    const d = mk([e('2024-05-01'), e('2025-12-28'), e('2025-12-29'), e('2026-01-01'), { ...e('2026-02-01'), type: 'despesa' }]);
    expect(['tudo', '12m', 'ano'].map((p) => servicesIn(d, p as 'tudo', '2026-12-28').length)).toEqual([4, 2, 1]);
  });
  it('tira o que a fonte não tem', () => { expect(clean('Óleo 🚗 5W-30\nfeito\u00a0“ok”')).toBe('Óleo 5W-30 feito “ok”'); });
});
