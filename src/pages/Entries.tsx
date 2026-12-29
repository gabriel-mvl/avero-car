import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Camera, Pencil } from 'lucide-preact';
import { data, getFile, prepareFile, putFile, remove, save, uid, useData } from '../lib/store';
import { byDateDesc, consumption, readings } from '../lib/calc';
import { longDate, shortDate, today } from '../lib/dates';
import { brl, dec1, dec2, km, parseNum } from '../lib/format';
import type { Entry, EntryType, StoredFile } from '../lib/types';
import { Area, Choice, Field, KmField, Switch, Top, attempt, toast } from '../ui';
import { back, go, leave } from '../router';
import { advance } from './Plan';

export const names: Record<EntryType, string> = { servico: 'Serviço', combustivel: 'Abastecimento', despesa: 'Despesa', km: 'Quilometragem' };

export function titleOf(e: Entry): string {
  if (e.title) return e.title;
  if (e.toll) return 'Pedágio';
  if (e.type === 'combustivel') return e.fuel || 'Abastecimento';
  const p = e.planIds?.map((i) => data.plans.find((x) => x.id === i)?.name).filter(Boolean) ?? [];
  return p.length > 2 ? `${p[0]} e mais ${p.length - 1}` : p.join(' e ') || names[e.type];
}

function Files({ ids, drop }: { ids: string[]; drop?: (id: string) => void }) {
  const [list, set] = useState<(StoredFile & { url: string })[]>([]);
  useEffect(() => {
    let urls: string[] = [], live = true;
    Promise.all(ids.map(getFile)).then((fs) => {
      if (!live) return;
      const l = fs.filter((f): f is StoredFile => !!f).map((f) => ({ ...f, url: URL.createObjectURL(new Blob([f.data], { type: f.type })) }));
      urls = l.map((x) => x.url); set(l);
    }).catch(console.error);
    return () => { live = false; urls.forEach((u) => URL.revokeObjectURL(u)); };
  }, [ids.join()]);
  return <div class="files">{list.map((f) => (
    <figure key={f.id}><a href={f.url} target="_blank" rel="noopener">{f.type.startsWith('image/') ? <img src={f.url} alt={f.name} /> : <span>{f.name}</span>}</a>
      {drop && <button type="button" onClick={() => drop(f.id)}>Remover</button>}</figure>))}</div>;
}

export function EntryView({ id }: { id: string }) {
  const d = useData(); const e = d.entries.find((x) => x.id === id);
  if (!e) return <main class="page"><Top title="Registro não encontrado" to="/linha" /></main>;
  const plans = (e.planIds ?? []).map((i) => d.plans.find((p) => p.id === i)).filter((p) => !!p);
  const c = consumption(d.entries).per.get(id);
  const rows: [string, string | undefined][] = [
    ['Data', longDate(e.date)], ['Quilometragem', e.km != null ? km(e.km) : undefined],
    ['Litros', e.liters ? `${dec2(e.liters)} l` : undefined], ['Preço por litro', e.liters && e.cost ? brl(e.cost / e.liters) : undefined],
    ['Tanque', e.type === 'combustivel' ? (e.full ? 'Completo' : 'Parcial') : undefined], ['Consumo', c ? `${dec1(c)} km/l` : undefined],
    [e.type === 'combustivel' ? 'Posto' : 'Local', e.place],
  ];
  return (
    <main class="page">
      <Top title={titleOf(e)} to="/linha"><a class="icon" href={`#/registro/${id}/editar`} aria-label="Editar registro"><Pencil /></a></Top>
      {!!e.cost && <div class="figure"><strong>{brl(e.cost)}</strong></div>}
      <dl class="rows figures">{rows.map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {plans.length > 0 && <section><h2>Itens do plano</h2><div class="rows">{plans.map((p) => <a class="row" key={p.id} href={'#/plano/' + p.id}><span class="main"><b>{p.name}</b></span></a>)}</div></section>}
      {e.notes && <section><h2>Observações</h2><p class="notes">{e.notes}</p></section>}
      {!!e.fileIds?.length && <section><h2>Anexos</h2><Files ids={e.fileIds} /></section>}
    </main>
  );
}

const num = (n?: number) => (n == null ? '' : String(n).replace('.', ','));
const round = (n: number, p: number) => Math.round(n * p) / p;

type Form = {
  date: string; k?: number; cost: string; title: string; place: string; notes: string; items: string[];
  liters: string; ppl: string; fuel: string; full: boolean; files: string[];
};
const drafts = {
  get(k: string): Form | undefined { try { return JSON.parse(sessionStorage.getItem('draft:' + k) ?? 'null') ?? undefined; } catch { return undefined; } },
  set(k: string, f: Form) { try { sessionStorage.setItem('draft:' + k, JSON.stringify(f)); } catch { /* sem rascunho */ } },
  drop(k: string) { try { sessionStorage.removeItem('draft:' + k); } catch { /* idem */ } },
};

export function EntryForm({ type: t, id, planId }: { type?: EntryType | 'pedagio'; id?: string; planId?: string }) {
  const old = data.entries.find((e) => e.id === id);
  const toll = old ? !!old.toll : t === 'pedagio';
  const type: EntryType = old?.type ?? (t === 'pedagio' ? 'despesa' : t && t in names ? t : 'servico');
  const key = id ?? [toll ? 'pedagio' : type, planId].filter(Boolean).join(':');
  const fresh = (): Form => {
    const lastFuel = data.entries.filter((e) => e.type === 'combustivel').sort(byDateDesc)[0];
    return { date: old?.date ?? today(), k: old?.km, cost: num(old?.cost), title: old?.title ?? '', place: old?.place ?? '', notes: old?.notes ?? '',
      items: old?.planIds ?? (planId ? [planId] : []), liters: num(old?.liters), ppl: old?.liters && old.cost ? num(round(old.cost / old.liters, 1000)) : '',
      fuel: old?.fuel ?? lastFuel?.fuel ?? 'Gasolina', full: old?.full ?? true, files: old?.fileIds ?? [] };
  };
  const [draft, setDraft] = useState(() => drafts.get(key));
  const [f, setF] = useState<Form>(() => draft ?? fresh());
  const [err, setErr] = useState<{ at: string; text: string }>();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null), form = useRef<HTMLFormElement>(null);
  // O rascunho fica guardado até salvar ou descartar: um gesto de voltar não perde nada.
  const change = (p: Partial<Form>) => { setF((x) => { const n = { ...x, ...p }; drafts.set(key, n); return n; }); setErr(undefined); };
  const at = (n: string) => (err?.at === n ? err.text : undefined);
  useEffect(() => { if (err) form.current?.querySelector<HTMLElement>('[aria-invalid=true], .error')?.focus(); }, [err]);

  // Litros, preço e total: preencha dois e o terceiro sai sozinho.
  const calc = (which: 'liters' | 'ppl' | 'cost', v: string) => {
    const n = { ...f, [which]: v }, L = parseNum(n.liters), P = parseNum(n.ppl), T = parseNum(n.cost);
    if (which === 'cost') { if (T && P) n.liters = num(round(T / P, 100)); else if (T && L) n.ppl = num(round(T / L, 1000)); }
    if (which === 'ppl') { if (P && T) n.liters = num(round(T / P, 100)); else if (P && L) n.cost = dec2(L * P); }
    if (which === 'liters') { if (L && P) n.cost = dec2(L * P); else if (L && T) n.ppl = num(round(T / L, 1000)); }
    change(n);
  };

  const rs = readings({ ...data, entries: data.entries.filter((e) => e.id !== id) });
  const before = rs.filter((r) => r.date <= f.date).at(-1), after = rs.find((r) => r.date > f.date);
  const kmHint = f.k != null && before && f.k < before.km && String(f.k).length >= String(before.km).length ? `Em ${shortDate(before.date)} o carro já tinha ${km(before.km)}. Confira.`
    : f.k != null && after && f.k > after.km ? `Em ${shortDate(after.date)} o carro tinha ${km(after.km)}. Confira.`
    : before ? `Última leitura: ${km(before.km)}` : undefined;
  const plans = toll ? [] : data.plans.filter((p) => (type === 'servico' ? p.rule === 'uso' : p.rule === 'data')).sort((a, b) => a.id.localeCompare(b.id));
  const places = [...new Set(data.entries.filter((e) => e.type === type && !!e.toll === toll && e.place).map((e) => e.place!))];

  // Folga de 5%: a bomba enche também o gargalo.
  const cap = data.car?.tank, over = !!cap && f.fuel !== 'GNV' && (parseNum(f.liters) ?? 0) > cap * 1.05;

  const attach = async (l: FileList | null) => {
    if (!l?.length) return;
    setBusy(true);
    const ids: string[] = [];
    await attempt(async () => { for (const x of l) { const s = await prepareFile(x); await putFile(s); ids.push(s.id); } });
    change({ files: [...f.files, ...ids] }); setBusy(false);
  };
  const submit = async (ev: Event) => {
    ev.preventDefault();
    const c = parseNum(f.cost), L = parseNum(f.liters), title = f.title.trim();
    const bad = (n: string, text: string) => setErr({ at: n, text });
    if (type !== 'despesa' && f.k == null) return bad('km', 'Informe a quilometragem. É ela que calcula a próxima vez.');
    if (type === 'combustivel' && !L) return bad('liters', 'Informe os litros, ou o total e o preço.');
    if (type === 'servico' && !f.items.length && !title) return bad('items', 'Marque o que foi feito ou descreva o serviço.');
    if (type === 'despesa' && !toll && !f.items.length && !title) return bad('items', 'Marque um item ou descreva a despesa.');
    if (type === 'despesa' && !c) return bad('cost', 'Informe o valor.');
    if (!f.date) return bad('date', 'Informe a data.');
    if (f.date > today()) return bad('date', 'A data está no futuro. Para um vencimento, crie um item no plano.');
    const e: Entry = { id: old?.id ?? uid(), type, date: f.date, km: f.k, cost: c, title: title || undefined, place: f.place.trim() || undefined,
      notes: f.notes.trim() || undefined, planIds: f.items.length ? f.items : undefined, fileIds: f.files.length ? f.files : undefined, toll: toll || undefined,
      ...(type === 'combustivel' ? { liters: L, fuel: f.fuel, full: f.full } : {}) };
    setBusy(true);
    const ok = await attempt(async () => {
      await save('entries', e);
      if (type === 'despesa') {
        const paid = f.items.filter((i) => !old?.planIds?.includes(i)).map((i) => data.plans.find((p) => p.id === i)).filter((p) => !!p);
        if (paid.length) await save('plans', ...paid.map(advance));
      }
    });
    setBusy(false);
    if (ok) { drafts.drop(key); back(old ? '/registro/' + e.id : '/'); if (toll && !old) toast('Pedágio anotado.', 'Anotar outro', () => go('/novo/pedagio')); else {
      const v = type === 'combustivel' ? consumption(data.entries).per.get(e.id) : undefined;
      toast(v ? `Consumo deste tanque: ${dec1(v)} ${e.fuel === 'GNV' ? 'km/m³' : 'km/l'}.` : old ? 'Registro atualizado.' : 'Anotado.');
    } }
  };
  const del = async () => {
    if (old && await attempt(() => remove('entries', old.id))) { drafts.drop(key); leave(old.id, '/linha'); toast('Registro apagado.', 'Desfazer', () => attempt(() => save('entries', old))); }
  };

  const kmField = <KmField label="Quilometragem no painel" value={f.k} set={(k) => change({ k })} hint={kmHint} error={at('km')} />;
  const date = <Field label="Data" type="date" max={today()} value={f.date} set={(v) => change({ date: v })} error={at('date')} />;
  const place = <><Field label={type === 'combustivel' ? 'Posto' : type === 'servico' ? 'Oficina' : 'Local'} value={f.place} set={(v) => change({ place: v })} list="places" maxLength={60} />
    <datalist id="places">{places.map((p) => <option value={p} key={p} />)}</datalist></>;
  // Praça já usada: sugere a última tarifa paga nela.
  const plaza = (v: string) => {
    const last = data.entries.filter((e) => e.toll && e.cost && e.place === v.trim()).sort(byDateDesc)[0];
    change({ place: v, ...(last && !f.cost ? { cost: dec2(last.cost!) } : {}) });
  };
  const files = <>{f.files.length > 0 && <Files ids={f.files} drop={(x) => change({ files: f.files.filter((i) => i !== x) })} />}
    <button type="button" class="secondary" disabled={busy} onClick={() => input.current!.click()}><Camera aria-hidden="true" />{f.files.length ? 'Anexar outra' : 'Anexar foto ou nota'}</button>
    <input ref={input} type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => { attach(e.currentTarget.files); e.currentTarget.value = ''; }} /></>;
  const notes = <Area label="Observações" value={f.notes} set={(v) => change({ notes: v })} />;
  const More = (c: ComponentChildren) => <details open={!!(old && (f.place || f.notes || f.files.length))}><summary>Mais detalhes</summary><div>{c}</div></details>;
  const items = plans.length > 0 && (
    <fieldset class="checks"><legend>{type === 'servico' ? 'O que foi feito?' : 'É de um destes?'}</legend>
      <div>{plans.map((p) => <label key={p.id}><input type="checkbox" checked={f.items.includes(p.id)}
        onChange={(e) => change({ items: e.currentTarget.checked ? [...f.items, p.id] : f.items.filter((i) => i !== p.id) })} /><span>{p.name}</span></label>)}</div>
      {at('items') && <p class="error" tabIndex={-1} role="alert">{at('items')}</p>}</fieldset>);
  const title = <Field label={f.items.length ? 'Descrição (opcional)' : plans.length ? 'Ou descreva' : 'Descrição'} value={f.title} set={(v) => change({ title: v })} maxLength={80}
    placeholder={type === 'servico' ? 'Amortecedor dianteiro' : 'Lavagem completa'} />;
  const cost = <Field label={type === 'servico' ? 'Valor (opcional)' : 'Valor'} pre="R$" inputMode="decimal" value={f.cost} set={(v) => change({ cost: v })} error={at('cost')} />;

  return (
    <main class="page">
      <Top title={old ? 'Editar registro' : toll ? 'Pedágio' : names[type]} to="/" />
      {draft && <p class="draft"><span>Rascunho recuperado.</span><button class="link" onClick={() => { drafts.drop(key); setDraft(undefined); setErr(undefined); setF(fresh()); }}>Descartar</button></p>}
      <form ref={form} onSubmit={submit} noValidate>
        {type === 'combustivel' && <>
          {kmField}
          <div class="trio">
            <Field label="Total" pre="R$" inputMode="decimal" value={f.cost} set={(v) => calc('cost', v)} />
            <Field label="Preço por litro" pre="R$" inputMode="decimal" value={f.ppl} set={(v) => calc('ppl', v)} />
            <Field label="Litros" inputMode="decimal" value={f.liters} set={(v) => calc('liters', v)} error={at('liters')} />
            {over && <p class="hint wide" role="status">Passa dos {num(cap)} litros do tanque. Confira.</p>}
          </div>
          <Choice label="Combustível" value={f.fuel} set={(v) => change({ fuel: v })} options={['Gasolina', 'Etanol', 'Diesel', 'GNV'].map((x) => [x, x])} />
          <Switch label="Completei o tanque" checked={f.full} set={(v) => change({ full: v })} />
          {date}{More(<>{place}{notes}{files}</>)}
        </>}
        {type === 'servico' && <>{items}{title}{kmField}{date}{cost}{files}{More(<>{place}{notes}</>)}</>}
        {toll && <><Field label="Praça ou rodovia (opcional)" value={f.place} set={plaza} list="places" maxLength={60} placeholder="Via Lagos" />
          <datalist id="places">{places.map((p) => <option value={p} key={p} />)}</datalist>{cost}{date}{More(<>{kmField}{notes}{files}</>)}</>}
        {type === 'despesa' && !toll && <>{items}{title}{cost}{date}{More(<>{kmField}{place}{notes}{files}</>)}</>}
        {type === 'km' && <>{kmField}{date}</>}
        <button class="primary" disabled={busy}>Salvar</button>
        {old && <button type="button" class="danger" onClick={del}>Apagar registro</button>}
      </form>
    </main>
  );
}
