import { useRef, useState } from 'preact/hooks';
import { data, deliver, exportAll, readBackup, remove, restore, save, saveCar, uid, useData, type Backup } from '../lib/store';
import { ago, daysBetween, longDate, toISO, today } from '../lib/dates';
import { normPlate } from '../lib/format';
import type { Fact } from '../lib/types';
import { Area, Choice, Field, KmField, Plate, Sheet, Switch, Top, attempt, toast } from '../ui';
import { back, leave } from '../router';

export const byId = (a: Fact, b: Fact) => a.id.localeCompare(b.id);
const copy = (f: Fact) => navigator.clipboard.writeText(f.value).then(() => toast(`${f.label} copiado.`), () => toast('Não foi possível copiar.'));
const tel = (v: string) => 'tel:' + v.replace(/[^\d+*#]/g, '');

export function FactRow({ f, edit }: { f: Fact; edit?: boolean }) {
  return (
    <div class="row fact">
      {edit || !f.value ? <a class="main" href={'#/carro/' + f.id}><small>{f.label}</small><b class={f.value ? '' : 'blank'}>{f.value || 'Adicionar'}</b></a>
        : <span class="main"><small>{f.label}</small><b>{f.value}</b></span>}
      {f.value && (f.kind === 'telefone' ? <a class="end link" href={tel(f.value)}>Ligar</a> : <button class="end link" onClick={() => copy(f)} aria-label={`Copiar ${f.label}`}>Copiar</button>)}
    </div>
  );
}

export function CarPage() {
  const d = useData(); const car = d.car!;
  const file = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup>();
  const facts = [...d.facts].sort(byId);
  const phones = facts.filter((f) => f.kind === 'telefone'), texts = facts.filter((f) => f.kind === 'texto');
  const calls = phones.filter((f) => f.value);
  const old = d.entries.length > 0 && (!car.lastBackup || daysBetween(car.lastBackup, today()) > 30);

  const backup = () => attempt(async () => {
    const f = await exportAll();
    if (await deliver(f)) { await saveCar({ ...data.car!, lastBackup: today() }); toast('Backup gerado. Guarde na nuvem ou no e-mail.'); }
  });
  const choose = async (f?: File) => {
    if (!f) return;
    try { setPending(readBackup(await f.text())); } catch (e) { toast((e as Error).message); }
  };
  return (
    <main class="page">
      <header class="car-head"><div><h1>{car.name}</h1>{car.year && <p class="sub">{car.year}</p>}</div>{car.plate && <Plate value={car.plate} />}</header>
      <a class="note" href="#/carro/editar">Editar carro</a>

      {calls.length > 0 && <section class="blue" aria-label="Telefones">{calls.map((f) => (
        <div key={f.id}><a href={tel(f.value)}><b>{f.label}</b><span class="num">{f.value}</span></a><a class="edit" href={'#/carro/' + f.id}>Editar</a></div>))}</section>}

      <section><h2 class="split"><span>Ficha</span><a class="link" href="#/carro/novo">Nova informação</a></h2>
        <div class="rows">{texts.map((f) => <FactRow f={f} edit key={f.id} />)}{phones.filter((f) => !f.value).map((f) => <FactRow f={f} edit key={f.id} />)}</div></section>

      <section><h2>Backup</h2>
        <p class={old ? 'sub attention' : 'sub'}>{car.lastBackup ? `Último backup ${ago(car.lastBackup)}.` : 'Nenhum backup ainda.'} Seus dados ficam só neste aparelho. Se ele for perdido ou o app for apagado, o backup é a única cópia.</p>
        <div class="actions"><button class="secondary" onClick={backup}>Fazer backup</button>
          <button class="secondary" onClick={() => file.current!.click()}>Restaurar</button></div>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { choose(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
      </section>
      <Sheet open={!!pending} close={() => setPending(undefined)} title="Substituir tudo por este backup?">
        {pending && <><p class="sub">O arquivo é de {longDate(toISO(new Date(pending.savedAt)))} e tem {pending.entries.length} registros. Os dados atuais, com {d.entries.length} registros, serão apagados.</p>
          <div class="actions"><button class="danger solid" onClick={() => attempt(async () => { await restore(pending); setPending(undefined); toast('Backup restaurado.'); })}>Substituir</button>
            <button class="secondary" onClick={() => setPending(undefined)}>Cancelar</button></div></>}
      </Sheet>
    </main>
  );
}

export function CarEdit() {
  const car = data.car!;
  const [name, setName] = useState(car.name); const [plate, setPlate] = useState(car.plate);
  const [year, setYear] = useState(car.year ?? ''); const [k, setK] = useState<number | undefined>(car.startKm);
  const submit = async (e: Event) => {
    e.preventDefault();
    if (!name.trim() || k == null) return;
    if (await attempt(() => saveCar({ ...data.car!, name: name.trim(), plate, year: year.trim() || undefined, startKm: k }))) { toast('Carro atualizado.'); back('/carro'); }
  };
  return (
    <main class="page"><Top title="Editar carro" to="/carro" />
      <form onSubmit={submit} noValidate>
        <Field label="Modelo ou apelido" value={name} set={setName} maxLength={40} error={name.trim() ? undefined : 'Escreva como você chama o carro.'} />
        <Field label="Placa" value={plate} set={(v) => setPlate(normPlate(v))} autoCapitalize="characters" spellcheck={false} hint={plate.length === 7 && <Plate value={plate} />} />
        <Field label="Ano e versão" value={year} set={setYear} placeholder="2021 LTZ, flex" maxLength={40} />
        <KmField label={`Km em ${longDate(car.startDate)}`} value={k} set={setK} hint="Leitura inicial. Para o número de hoje, use Atualizar no Início." error={k == null ? 'Informe a quilometragem.' : undefined} />
        <button class="primary">Salvar</button>
      </form></main>
  );
}

export function FactEdit({ id }: { id: string }) {
  const f = data.facts.find((x) => x.id === id);
  const [label, setLabel] = useState(f?.label ?? ''); const [value, setValue] = useState(f?.value ?? '');
  const [kind, setKind] = useState<Fact['kind']>(f?.kind ?? 'texto'); const [pinned, setPinned] = useState(!!f?.pinned);
  const [tried, setTried] = useState(false);
  const submit = async (e: Event) => {
    e.preventDefault(); setTried(true);
    if (!label.trim()) return;
    if (await attempt(() => save('facts', { id: f?.id ?? uid(), label: label.trim(), value: value.trim(), kind, pinned }))) { toast('Informação salva.'); back('/carro'); }
  };
  const del = async () => {
    if (f && await attempt(() => remove('facts', f.id))) { leave(f.id, '/carro'); toast(`${f.label} apagado.`, 'Desfazer', () => attempt(() => save('facts', f))); }
  };
  return (
    <main class="page"><Top title={f ? f.label : 'Nova informação'} to="/carro" />
      <form onSubmit={submit} noValidate>
        {!f && <Choice label="Tipo" value={kind} set={setKind} options={[['texto', 'Texto'], ['telefone', 'Telefone']]} />}
        <Field label="Nome" value={label} set={setLabel} placeholder={kind === 'telefone' ? 'Guincho' : 'Código do rádio'} maxLength={40} error={tried && !label.trim() ? 'Dê um nome à informação.' : undefined} />
        {kind === 'telefone' ? <Field label="Telefone" type="tel" value={value} set={setValue} /> : <Area label="Conteúdo" value={value} set={setValue} />}
        <Switch label="Mostrar no Início" checked={pinned} set={setPinned} />
        <button class="primary">Salvar</button>
        {f && <button type="button" class="danger" onClick={del}>Apagar</button>}
      </form></main>
  );
}
