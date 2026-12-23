import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { data, getFile, prepareFile, putFile, remove, save, uid, useData } from '../lib/store';
import { byDateDesc, consumption, readings } from '../lib/calc';
import { longDate, monthYear, shortDate, today } from '../lib/dates';
import { brl, dec1, dec2, fold, km, parseNum } from '../lib/format';
import type { Entry, EntryType, StoredFile } from '../lib/types';
import { Area, Choice, Field, KmField, Switch, Top, attempt, toast } from '../ui';
import { back, leave } from '../router';
import { advance } from './Plan';

const names: Record<EntryType, string> = { servico: 'Serviço', combustivel: 'Abastecimento', despesa: 'Despesa', km: 'Quilometragem' };

export function titleOf(e: Entry): string {
  if (e.title) return e.title;
  if (e.type === 'combustivel') return e.fuel || 'Abastecimento';
  const p = e.planIds?.map((i) => data.plans.find((x) => x.id === i)?.name).filter(Boolean) ?? [];
  return p.length > 2 ? `${p[0]} e mais ${p.length - 1}` : p.join(' e ') || names[e.type];
}

export function EntryRow({ e, extra }: { e: Entry; extra?: string }) {
  const sub = [shortDate(e.date), e.type !== 'km' && e.km != null && km(e.km), e.type === 'combustivel' && e.liters && `${dec1(e.liters)} l`, extra, e.place].filter(Boolean).join(', ');
  return (
    <a class="row" href={'#/registro/' + e.id}>
      <span class="main"><b>{titleOf(e)}</b><small>{sub}</small></span>
      <span class="end num">{e.type === 'km' ? km(e.km!) : e.cost ? brl(e.cost) : ''}</span>
    </a>
  );
}

type Filter = 'todos' | EntryType;
export function History() {
  const d = useData();
  const [q, setQ] = useState(''); const [f, setF] = useState<Filter>('todos');
  const cons = useMemo(() => consumption(d.entries).per, [d.entries]);
  const list = d.entries.filter((e) => (f === 'todos' || e.type === f) &&
    (!q || fold([titleOf(e), e.place, e.notes, ...(e.planIds ?? []).map((i) => d.plans.find((p) => p.id === i)?.name)].join(' ')).includes(fold(q.trim())))).sort(byDateDesc);
  const groups = new Map<string, Entry[]>();
  for (const e of list) { const m = e.date.slice(0, 7); groups.set(m, [...(groups.get(m) ?? []), e]); }
  const months = [...groups];
  return (
    <main class="page">
      <header class="head"><h1>Histórico</h1></header>
      {d.entries.length > 0 && <>
        <input class="search" type="search" aria-label="Buscar no histórico" placeholder="Buscar peça, oficina, posto" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
        <Choice label="Mostrar" value={f} set={setF} options={[['todos', 'Tudo'], ['servico', 'Serviços'], ['combustivel', 'Combustível'], ['despesa', 'Despesas']]} />
      </>}
      {months.map(([m, es]) => {
        const sum = es.reduce((s, e) => s + (e.cost ?? 0), 0);
        return <section key={m}><h2 class="split"><span>{monthYear(m + '-01')}</span>{sum > 0 && <span class="num">{brl(sum)}</span>}</h2>
          <div class="rows">{es.map((e) => <EntryRow e={e} key={e.id} extra={cons.has(e.id) ? `${dec1(cons.get(e.id)!)} km/l` : undefined} />)}</div></section>;
      })}
      {!list.length && <p class="lead">{d.entries.length ? 'Nada encontrado com esse filtro.' : 'Tudo o que você anotar aparece aqui, do mais novo para o mais antigo. Toque em Anotar para começar.'}</p>}
    </main>
  );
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
  if (!e) return <main class="page"><Top title="Registro não encontrado" to="/historico" /></main>;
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
      <Top title={titleOf(e)} to="/historico"><a class="link" href={`#/registro/${id}/editar`}>Editar</a></Top>
      {!!e.cost && <div class="big"><strong class="num">{brl(e.cost)}</strong></div>}
      <dl class="rows figures">{rows.map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {plans.length > 0 && <section><h2>Itens do plano</h2><div class="rows">{plans.map((p) => <a class="row" key={p.id} href={'#/plano/' + p.id}><span class="main"><b>{p.name}</b></span></a>)}</div></section>}
      {e.notes && <section><h2>Observações</h2><p class="notes">{e.notes}</p></section>}
      {!!e.fileIds?.length && <section><h2>Anexos</h2><Files ids={e.fileIds} /></section>}
    </main>
  );
}

const num = (n?: number) => (n == null ? '' : String(n).replace('.', ','));

export function EntryForm({ type: t, id, planId }: { type?: EntryType; id?: string; planId?: string }) {
  const old = data.entries.find((e) => e.id === id);
  const type: EntryType = old?.type ?? (t && t in names ? t : 'servico');
  const lastFuel = data.entries.filter((e) => e.type === 'combustivel').sort(byDateDesc)[0];
  const [date, setDate] = useState(old?.date ?? today());
  const [k, setK] = useState(old?.km);
  const [cost, setCost] = useState(num(old?.cost));
  const [title, setTitle] = useState(old?.title ?? '');
  const [place, setPlace] = useState(old?.place ?? '');
  const [notes, setNotes] = useState(old?.notes ?? '');
  const [items, setItems] = useState<string[]>(old?.planIds ?? (planId ? [planId] : []));
  const [liters, setLiters] = useState(num(old?.liters));
  const [ppl, setPpl] = useState(old?.liters && old.cost ? num(Math.round(old.cost / old.liters * 1000) / 1000) : '');
  const [fuel, setFuel] = useState(old?.fuel ?? lastFuel?.fuel ?? 'Gasolina');
  const [full, setFull] = useState(old?.full ?? true);
  const [files, setFiles] = useState<string[]>(old?.fileIds ?? []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const input = useRef<HTMLInputElement>(null);

  // Litros, preço e total: preencha dois e o terceiro sai sozinho.
  const calc = (which: 'l' | 'p' | 't', v: string) => {
    const L = parseNum(which === 'l' ? v : liters), P = parseNum(which === 'p' ? v : ppl), T = parseNum(which === 't' ? v : cost);
    if (which === 'l') { setLiters(v); if (L && P) setCost(dec2(L * P)); else if (L && T) setPpl(num(Math.round(T / L * 1000) / 1000)); }
    if (which === 'p') { setPpl(v); if (P && T) setLiters(num(Math.round(T / P * 100) / 100)); else if (P && L) setCost(dec2(L * P)); }
    if (which === 't') { setCost(v); if (T && P) setLiters(num(Math.round(T / P * 100) / 100)); else if (T && L) setPpl(num(Math.round(T / L * 1000) / 1000)); }
  };

  const rs = readings({ ...data, entries: data.entries.filter((e) => e.id !== id) });
  const before = rs.filter((r) => r.date <= date).at(-1), after = rs.find((r) => r.date > date);
  const kmHint = k != null && String(k).length >= String(before?.km ?? 0).length && before && k < before.km ? `Em ${shortDate(before.date)} o carro já tinha ${km(before.km)}. Confira.`
    : k != null && after && k > after.km ? `Em ${shortDate(after.date)} o carro tinha ${km(after.km)}. Confira.`
    : before ? `Última leitura: ${km(before.km)}` : undefined;

  const plans = data.plans.filter((p) => type === 'servico' ? p.rule === 'uso' : p.rule === 'data').sort((a, b) => a.name.localeCompare(b.name));
  const places = [...new Set(data.entries.filter((e) => e.type === type && e.place).map((e) => e.place!))];

  const attach = async (l: FileList | null) => {
    if (!l?.length) return;
    setBusy(true);
    await attempt(async () => { for (const f of l) { const s = await prepareFile(f); await putFile(s); setFiles((x) => [...x, s.id]); } });
    setBusy(false);
  };
  const submit = async (ev: Event) => {
    ev.preventDefault();
    const c = parseNum(cost), L = parseNum(liters);
    if (!date) return setErr('Informe a data.');
    if (date > today()) return setErr('A data está no futuro. Para um vencimento, crie um item no plano.');
    if (type === 'combustivel' && !L) return setErr('Informe os litros, ou o total e o preço por litro.');
    if (type !== 'despesa' && k == null) return setErr('Informe a quilometragem. É ela que calcula a próxima vez.');
    if (type === 'servico' && !items.length && !title.trim()) return setErr('Marque um item do plano ou descreva o serviço.');
    if (type === 'despesa' && !c) return setErr('Informe o valor.');
    if (type === 'despesa' && !items.length && !title.trim()) return setErr('Diga com o que foi a despesa.');
    const e: Entry = { id: old?.id ?? uid(), type, date, km: k, cost: c, title: title.trim() || undefined, place: place.trim() || undefined,
      notes: notes.trim() || undefined, planIds: items.length ? items : undefined, fileIds: files.length ? files : undefined,
      ...(type === 'combustivel' ? { liters: L, fuel, full } : {}) };
    const ok = await attempt(async () => {
      await save('entries', e);
      if (type === 'despesa') {
        const fresh = items.filter((i) => !old?.planIds?.includes(i)).map((i) => data.plans.find((p) => p.id === i)).filter((p) => !!p);
        if (fresh.length) await save('plans', ...fresh.map(advance));
      }
    });
    if (ok) { toast(old ? 'Registro atualizado.' : 'Anotado.'); back(old ? '/registro/' + e.id : '/'); }
  };
  const del = async () => {
    if (old && await attempt(() => remove('entries', old.id))) { leave(old.id, '/historico'); toast('Registro apagado.', 'Desfazer', () => attempt(() => save('entries', old))); }
  };

  return (
    <main class="page">
      <Top title={old ? 'Editar registro' : names[type]} to="/" />
      <form onSubmit={submit} noValidate>
        {type === 'combustivel' && <>
          <KmField label="Quilometragem no painel" value={k} set={setK} hint={kmHint} />
          <div class="trio">
            <Field label="Total" pre="R$" inputMode="decimal" value={cost} set={(v) => calc('t', v)} />
            <Field label="Preço por litro" pre="R$" inputMode="decimal" value={ppl} set={(v) => calc('p', v)} />
            <Field label="Litros" unit="l" inputMode="decimal" value={liters} set={(v) => calc('l', v)} />
          </div>
          <Choice label="Combustível" value={fuel} set={setFuel} options={['Gasolina', 'Etanol', 'Diesel', 'GNV'].map((x) => [x, x])} />
          <Switch label="Completei o tanque" checked={full} set={setFull} />
        </>}
        {type !== 'combustivel' && type !== 'km' && plans.length > 0 && (
          <fieldset class="checks"><legend>{type === 'servico' ? 'O que foi feito' : 'É de um destes?'}</legend>
            <div>{plans.map((p) => <label key={p.id}><input type="checkbox" checked={items.includes(p.id)}
              onChange={(e) => setItems(e.currentTarget.checked ? [...items, p.id] : items.filter((i) => i !== p.id))} /><span>{p.name}</span></label>)}</div></fieldset>)}
        {(type === 'servico' || type === 'despesa') && <Field label={items.length ? 'Descrição (opcional)' : 'Descrição'} value={title} set={setTitle} maxLength={80}
          placeholder={type === 'servico' ? 'Troca do amortecedor dianteiro' : 'Lavagem completa'} />}
        {type === 'despesa' && <Field label="Valor" pre="R$" inputMode="decimal" value={cost} set={setCost} />}
        {(type === 'servico' || type === 'km') && <KmField label="Quilometragem no painel" value={k} set={setK} hint={kmHint} />}
        {type === 'servico' && <Field label="Valor (opcional)" pre="R$" inputMode="decimal" value={cost} set={setCost} />}
        <Field label="Data" type="date" max={today()} value={date} set={setDate} />
        {type !== 'km' && <>
          <Field label={type === 'combustivel' ? 'Posto (opcional)' : type === 'servico' ? 'Oficina (opcional)' : 'Local (opcional)'} value={place} set={setPlace} list="places" maxLength={60} />
          <datalist id="places">{places.map((p) => <option value={p} key={p} />)}</datalist>
          <Area label="Observações (opcional)" value={notes} set={setNotes} />
          {files.length > 0 && <Files ids={files} drop={(x) => setFiles(files.filter((i) => i !== x))} />}
          <button type="button" class="secondary" disabled={busy} onClick={() => input.current!.click()}>{busy ? 'Guardando anexo' : 'Anexar foto ou nota'}</button>
          <input ref={input} type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => { attach(e.currentTarget.files); e.currentTarget.value = ''; }} />
        </>}
        {err && <p class="error" role="alert">{err}</p>}
        <button class="primary" disabled={busy}>Salvar</button>
        {old && <button type="button" class="danger" onClick={del}>Apagar registro</button>}
      </form>
    </main>
  );
}
