import { useEffect, useRef, useState } from 'preact/hooks';
import { Camera, ChevronRight, Copy, Pencil, Phone, Plus } from 'lucide-preact';
import { data, deliver, exportAll, getFile, prepareFile, putFile, readBackup, remove, restore, save, saveCar, uid, useData, type Backup } from '../lib/store';
import { ago, daysBetween, longDate, toISO, today } from '../lib/dates';
import { normPlate, parseNum } from '../lib/format';
import type { Fact } from '../lib/types';
import { Area, Choice, Field, H1, KmField, Plate, Sheet, Switch, Top, attempt, toast } from '../ui';
import { getTheme, setTheme, type Theme } from '../theme';
import { back, leave } from '../router';

export function usePhoto(id?: string) {
  const [url, set] = useState<string>();
  useEffect(() => {
    let u: string | undefined, live = true;
    set(undefined);
    if (id) getFile(id).then((f) => { if (f && live) set(u = URL.createObjectURL(new Blob([f.data], { type: f.type }))); }).catch(console.error);
    return () => { live = false; if (u) URL.revokeObjectURL(u); };
  }, [id]);
  return url;
}

export const byId = (a: Fact, b: Fact) => a.id.localeCompare(b.id);
const copy = (f: Fact) => navigator.clipboard.writeText(f.value).then(() => toast(`${f.label} copiado.`), () => toast('Não foi possível copiar.'));
const tel = (v: string) => 'tel:' + v.replace(/[^\d+*#]/g, '');

export function FactRow({ f, edit }: { f: Fact; edit?: boolean }) {
  const text = <><small>{f.label}</small><b class={f.value ? '' : 'blank'}>{f.value || 'Adicionar'}</b></>;
  return (
    <div class="row fact">
      {edit || !f.value ? <a class="main" href={'#/carro/' + f.id}>{text}</a> : <span class="main">{text}</span>}
      {f.value && (f.kind === 'telefone' ? <a class="icon" href={tel(f.value)} aria-label={`Ligar para ${f.label}`}><Phone /></a>
        : <button class="icon" onClick={() => copy(f)} aria-label={`Copiar ${f.label}`}><Copy /></button>)}
    </div>
  );
}

export function CarPage() {
  const d = useData(); const car = d.car!;
  const file = useRef<HTMLInputElement>(null), cam = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup>();
  const [theme, setT] = useState<Theme>(getTheme);
  const photo = usePhoto(car.photoId);
  const facts = [...d.facts].sort(byId);
  const old = d.entries.length > 0 && (!car.lastBackup || daysBetween(car.lastBackup, today()) > 30);

  const backup = () => attempt(async () => {
    const f = await exportAll();
    if (await deliver(f)) { await saveCar({ ...data.car!, lastBackup: today() }); toast('Backup gerado. Guarde na nuvem ou no e-mail.'); }
  });
  const choose = async (f?: File) => {
    if (!f) return;
    try { setPending(readBackup(await f.text())); } catch (e) { toast((e as Error).message); }
  };
  const shoot = (f?: File) => f && attempt(async () => { const s = await prepareFile(f); await putFile(s); await saveCar({ ...data.car!, photoId: s.id }); });
  return (
    <main class="page">
      <div class="panel garage">
        <div class={car.photoId ? 'cover' : undefined}>
          {photo && <img src={photo} alt={`Foto do ${car.name}`} />}
          <header class="head"><div><H1>{car.name}</H1>{car.year && <p class="sub">{car.year}</p>}</div>{car.plate && <Plate value={car.plate} />}</header>
        </div>
        <div class="pair">
          <button class="secondary" onClick={() => cam.current!.click()}><Camera aria-hidden="true" />{car.photoId ? 'Trocar foto' : 'Adicionar foto'}</button>
          <a class="secondary" href="#/carro/editar"><Pencil aria-hidden="true" />Editar</a>
        </div>
      </div>
      <input ref={cam} type="file" accept="image/*" hidden onChange={(e) => { shoot(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />

      <div class="rows boxed"><a class="row" href="#/plano"><span class="main"><b>Fichas do carro</b><small>{d.plans.length} itens acompanhados</small></span><ChevronRight aria-hidden="true" /></a>
        <a class="row" href="#/relatorio/manutencao"><span class="main"><b>Relatório de manutenção</b></span><ChevronRight aria-hidden="true" /></a>
        <a class="row" href="#/relatorio"><span class="main"><b>Relatório de gastos e consumo</b></span><ChevronRight aria-hidden="true" /></a></div>

      <section><h2 class="split"><span>Ficha</span><a class="icon" href="#/carro/novo" aria-label="Nova informação"><Plus /></a></h2>
        <div class="rows">{facts.map((f) => <FactRow f={f} edit key={f.id} />)}</div></section>

      <section><h2>Aparência</h2><Choice label="Tema" value={theme} set={(t) => { setTheme(t); setT(t); }} options={[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']]} /></section>

      <section><h2>Backup</h2>
        <p class={old ? 'sub attention' : 'sub'}>{car.lastBackup ? `Último backup ${ago(car.lastBackup)}.` : 'Nenhum backup ainda.'} Seus dados ficam só neste aparelho. Sem backup, perder o aparelho é perder tudo.</p>
        <div class="pair"><button class="secondary" onClick={backup}>Fazer backup</button><button class="secondary" onClick={() => file.current!.click()}>Restaurar</button></div>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { choose(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
      </section>
      <Sheet open={!!pending} close={() => setPending(undefined)} title="Substituir tudo?">
        {pending && <><p class="lead">O backup é de {longDate(toISO(new Date(pending.savedAt)))} e tem {pending.entries.length} registros. Os dados atuais, com {d.entries.length} registros, serão apagados.</p>
          <div class="actions"><button class="danger solid" onClick={() => attempt(async () => { await restore(pending); setPending(undefined); toast('Backup restaurado.'); })}>Substituir</button>
            <button class="secondary" onClick={() => setPending(undefined)}>Cancelar</button></div></>}
      </Sheet>
    </main>
  );
}

export function CarEdit() {
  const car = data.car!;
  const [name, setName] = useState(car.name); const [plate, setPlate] = useState(car.plate);
  const photo = usePhoto(car.photoId);
  const [year, setYear] = useState(car.year ?? ''); const [k, setK] = useState<number | undefined>(car.startKm);
  const [tank, setTank] = useState(car.tank ? String(car.tank).replace('.', ',') : '');
  const liters = parseNum(tank), badTank = !!tank.trim() && !(liters && liters >= 5 && liters <= 200);
  const submit = async (e: Event) => {
    e.preventDefault();
    if (badTank || !name.trim() || k == null) return;
    if (await attempt(() => saveCar({ ...data.car!, name: name.trim(), plate, year: year.trim() || undefined, startKm: k, tank: liters }))) { toast('Carro atualizado.'); back('/carro'); }
  };
  return (
    <main class="page"><Top title="Editar carro" to="/carro" />
      <form onSubmit={submit} noValidate>
        <Field label="Modelo ou apelido" value={name} set={setName} maxLength={40} error={name.trim() ? undefined : 'Escreva como você chama o carro.'} />
        <Field label="Placa" value={plate} set={(v) => setPlate(normPlate(v))} autoCapitalize="characters" spellcheck={false} hint={plate.length === 7 && <Plate value={plate} />} />
        <Field label="Ano e versão" value={year} set={setYear} placeholder="2021 LTZ, flex" maxLength={40} />
        <Field label="Capacidade do tanque (opcional)" unit="litros" inputMode="decimal" value={tank} set={setTank} maxLength={6} hint="Está no manual. Serve para calcular quanto o carro roda com um tanque."
          error={badTank ? 'Informe um valor entre 5 e 200 litros.' : undefined} />
        <KmField label={`Km em ${longDate(car.startDate)}`} value={k} set={setK} hint="Leitura inicial. Para o número de hoje, use Atualizar no Início." error={k == null ? 'Informe a quilometragem.' : undefined} />
        <button class="primary">Salvar</button>
        {photo && <button type="button" class="danger" onClick={() => attempt(() => saveCar({ ...data.car!, photoId: undefined }))}>Remover foto</button>}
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
