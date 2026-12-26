export type Car = {
  name: string; plate: string; year?: string;
  startKm: number; startDate: string; lastBackup?: string; photoId?: string;
  tank?: number; // litros
  seeds?: number; // versão dos itens iniciais que este carro já recebeu
};

export type PartId = 'motor' | 'freios' | 'rodas' | 'transmissao' | 'eletrica' | 'cabine' | 'documentos' | 'outros';

/** "uso": repete por km e/ou meses. "data": vence numa data fixa (IPVA, seguro...). */
export type Plan = {
  id: string; name: string; rule: 'uso' | 'data';
  everyKm?: number; everyMonths?: number;
  baseKm?: number; baseDate?: string;
  dueDate?: string;
  part?: PartId; // só quando a pessoa escolhe; sem isso, vale o nome
};

export type EntryType = 'servico' | 'combustivel' | 'despesa' | 'km';
export type Entry = {
  id: string; type: EntryType; date: string; km?: number; cost?: number;
  title?: string; place?: string; notes?: string;
  planIds?: string[]; fileIds?: string[];
  liters?: number; fuel?: string; full?: boolean;
  toll?: boolean; // despesa de pedágio
};

export type Fact = { id: string; label: string; value: string; kind: 'texto' | 'telefone'; pinned?: boolean };
export type StoredFile = { id: string; name: string; type: string; data: ArrayBuffer };

export type Data = { car?: Car; plans: Plan[]; entries: Entry[]; facts: Fact[] };
