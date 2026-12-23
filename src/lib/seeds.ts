import type { Fact, Plan } from './types';
import { uid } from './store';

const use: [string, number | undefined, number | undefined][] = [
  ['Óleo e filtro do motor', 10000, 12],
  ['Filtro de ar do motor', 20000, 24],
  ['Filtro de cabine', 15000, 12],
  ['Rodízio de pneus', 10000, undefined],
  ['Alinhamento e balanceamento', 10000, 12],
  ['Pastilhas de freio', 20000, undefined],
  ['Fluido de freio', undefined, 24],
  ['Líquido de arrefecimento', 50000, 36],
  ['Velas de ignição', 40000, undefined],
  ['Bateria', undefined, 36],
];
export const seedPlans = (): Plan[] => [
  ...use.map(([name, everyKm, everyMonths]) => ({ id: uid(), name, rule: 'uso' as const, everyKm, everyMonths })),
  ...[['IPVA', 12], ['Licenciamento', 12], ['Seguro', 12], ['CNH', undefined]].map(([name, m]) =>
    ({ id: uid(), name: name as string, rule: 'data' as const, everyMonths: m as number | undefined })),
];

export const seedFacts = (): Fact[] => {
  const t = (label: string, pinned = false): Fact => ({ id: uid(), label, value: '', kind: 'texto', pinned });
  const p = (label: string): Fact => ({ id: uid(), label, value: '', kind: 'telefone' });
  return [
    t('Calibragem', true), t('Óleo do motor', true), t('Medida dos pneus'), t('Bateria'),
    t('Renavam'), t('Chassi'), t('Apólice do seguro'),
    p('Assistência 24h'), p('Mecânico'),
  ];
};
