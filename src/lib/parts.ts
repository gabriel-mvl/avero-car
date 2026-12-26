import type { Entry, PartId, Plan } from './types';
import { fold } from './format';

/** Na ordem em que aparecem. As palavras decidem o grupo quando a pessoa não escolheu um. */
export const PARTS: { id: PartId; name: string; words: RegExp }[] = [
  { id: 'freios', name: 'Freios', words: /freio|pastilha|abs\b/ },
  { id: 'transmissao', name: 'Transmissão', words: /cambio|embreagem|transmissao|homocinetica|diferencial/ },
  { id: 'cabine', name: 'Cabine', words: /cabine|ar[- ]condicionado|palheta|limpador|para-?brisa|vidro|banco|estofado|higieniza/ },
  { id: 'rodas', name: 'Pneus e suspensão', words: /pneu|roda|rodizio|alinhamento|balanceamento|amortecedor|suspensao|direcao|bieleta|pivo\b|bandeja|mola|rolamento|calibragem/ },
  { id: 'eletrica', name: 'Elétrica', words: /bateria|alternador|motor de arranque|lampada|farol|farois|lanterna|fusivel|eletric|sensor/ },
  { id: 'motor', name: 'Motor', words: /motor|oleo|vela|correia|filtro|arrefecimento|radiador|bomba|injecao|bico|escapamento|catalisador|junta|coxim|combustivel/ },
  { id: 'documentos', name: 'Documentos', words: /ipva|licenciamento|seguro|cnh|dpvat|vistoria|crlv/ },
  { id: 'outros', name: 'Outros', words: /$^/ },
];
const ORDER: PartId[] = ['motor', 'freios', 'rodas', 'transmissao', 'eletrica', 'cabine', 'documentos', 'outros'];
export const partList = ORDER.map((id) => PARTS.find((p) => p.id === id)!);

const guess = (s: string): PartId => { const t = fold(s); return PARTS.find((p) => p.words.test(t))?.id ?? 'outros'; };
export const partOf = (p: Pick<Plan, 'name' | 'rule' | 'part'>): PartId => {
  if (p.part) return p.part;
  const g = guess(p.name);
  return g === 'outros' && p.rule === 'data' ? 'documentos' : g;
};

/** Partes em que um serviço ou pagamento mexeu. Sem item do plano, vale a descrição. */
export function partsOf(e: Entry, plans: Plan[]): PartId[] {
  const linked = (e.planIds ?? []).map((i) => plans.find((p) => p.id === i)).filter((p) => !!p);
  if (linked.length) return [...new Set(linked.map(partOf))];
  return e.type === 'servico' && e.title ? [guess(e.title)] : [];
}
