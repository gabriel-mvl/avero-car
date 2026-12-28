import type { Data, Entry } from './types';
import { byDateDesc } from './calc';
import { addDays, addMonths } from './dates';

export type Period = 'tudo' | '12m' | 'ano';
/** Primeiro dia do período, ou vazio para todo o histórico. */
export const startOf = (p: Period, now: string) => p === 'ano' ? now.slice(0, 4) + '-01-01' : p === '12m' ? addDays(addMonths(now, -12), 1) : '';
export const servicesIn = (d: Data, p: Period, now: string): Entry[] =>
  d.entries.filter((e) => e.type === 'servico' && e.date >= startOf(p, now) && e.date <= now).sort(byDateDesc);
