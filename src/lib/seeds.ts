import type { Data, Fact, Plan } from './types';
import { fold } from './format';
import { uid } from './store';

const use: [string, number | undefined, number | undefined][] = [
  ['Óleo e filtro do motor', 10000, 12],
  ['Filtro de ar do motor', 20000, 24],
  ['Filtro de cabine', 15000, 12],
  ['Rodízio de pneus', 10000, undefined],
  ['Alinhamento e balanceamento', 10000, 12],
  ['Pastilhas de freio', 20000, undefined],
  ['Fluido de freio', undefined, 24],
  ['Correia dentada', 60000, 48],
  ['Líquido de arrefecimento', 50000, 36],
  ['Velas de ignição', 40000, undefined],
  ['Bateria', undefined, 36],
];
export const seedPlans = (): Plan[] => [
  ...use.map(([name, everyKm, everyMonths]) => ({ id: uid(), name, rule: 'uso' as const, everyKm, everyMonths })),
  ...[['IPVA', 12], ['Licenciamento', 12], ['Seguro', 12], ['CNH', undefined]].map(([name, m]) =>
    ({ id: uid(), name: name as string, rule: 'data' as const, everyMonths: m as number | undefined })),
];

/** Sobe quando um item inicial novo precisa chegar a carros já cadastrados. */
export const SEEDS = 2;
export const isBelt = (name: string) => { const t = fold(name); return /correia/.test(t) && !/alternador|acessorio|poly|ar[- ]condicionado|direcao/.test(t); };
/** O que falta num carro cadastrado antes. Só vale uma vez: quem tirar o item não o recebe de novo. */
export const newSeeds = (d: Pick<Data, 'car' | 'plans'>): Plan[] =>
  d.car && (d.car.seeds ?? 1) < 2 && !d.plans.some((p) => isBelt(p.name)) ? seedPlans().filter((p) => isBelt(p.name)) : [];

export const seedFacts = (): Fact[] => {
  const t = (label: string, pinned = false): Fact => ({ id: uid(), label, value: '', kind: 'texto', pinned });
  const p = (label: string): Fact => ({ id: uid(), label, value: '', kind: 'telefone' });
  return [
    t('Calibragem', true), t('Óleo do motor', true), t('Medida dos pneus'), t('Bateria'),
    t('Renavam'), t('Chassi'), t('Apólice do seguro'),
    p('Assistência 24h'), p('Mecânico'),
  ];
};
