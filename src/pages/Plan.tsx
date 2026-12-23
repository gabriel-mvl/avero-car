import { useState } from 'preact/hooks';
import { data, deliver, remove, save, uid, useData } from '../lib/store';
import { allStatus, byDateDesc, currentReading, status, type Status } from '../lib/calc';
import { addMonths, longDate, shortMonth, span, today } from '../lib/dates';
import { int, km } from '../lib/format';
import { Choice, Field, KmField, Top, attempt, toast } from '../ui';
import { back, leave, swap } from '../router';
import { icsFile } from '../lib/ics';
import type { Plan } from '../lib/types';
import { EntryRow } from './Entries';
import { left } from './Home';

const every = (p: Plan) => [p.everyKm && km(p.everyKm), p.everyMonths && (p.everyMonths === 1 ? '1 mês' : p.everyMonths % 12 ? `${p.everyMonths} meses` : span(p.everyMonths / 12 * 365.25).replace(/^12 meses$/, '1 ano'))].filter(Boolean).join(' ou ');
const when = (s: Status) => s.state === 'falta' ? (every(s.plan) ? `A cada ${every(s.plan)}` : 'Sem data')
  : s.by === 'data' ? longDate(s.dueDate!) : s.kmLeft! > 0 ? `Aos ${km(s.dueKm!)}, cerca de ${shortMonth(s.etaDate!)}` : `Era aos ${km(s.dueKm!)}`;

function Group({ title, list, note }: { title: string; list: Status[]; note?: string }) {
  if (!list.length) return null;
  return (
    <section><h2>{title}</h2>{note && <p class="sub">{note}</p>}
      <div class="rows">{list.map((s) => (
        <a class="row" key={s.plan.id} href={`#/plano/${s.plan.id}${s.state === 'falta' ? '/editar' : ''}`}>
          <span class="main"><b>{s.plan.name}</b><small>{when(s)}</small></span>
          <span class={`end num ${s.state}`}>{s.state === 'vencido' ? <><i>passou</i> {left(s)}</> : left(s)}</span>
        </a>))}</div>
    </section>
  );
}

export function PlanList() {
  const d = useData(); const all = allStatus(d, today());
  const by = (...st: string[]) => all.filter((s) => st.includes(s.state));
  return (
    <main class="page">
      <header class="head"><h1>Plano</h1><a class="link" href="#/plano/novo">Novo item</a></header>
      <Group title="Vencidos" list={by('vencido')} />
      <Group title="Em breve" list={by('perto')} />
      <Group title="Em dia" list={by('ok')} />
      <Group title="Falta informar" list={by('falta')} note="Toque em cada item e diga quando foi a última vez. Os intervalos são comuns no mercado: confira os do manual do seu carro." />
      {!all.length && <p class="lead">Nenhum item no plano. Crie o primeiro, como óleo, pneus ou IPVA.</p>}
    </main>
  );
}

function Road({ s }: { s: Status }) {
  const useKm = s.by === 'km';
  const a = useKm ? s.last?.km : s.last?.date; if (a == null) return null;
  const total = useKm ? s.dueKm! - (a as number) : (Date.parse(s.dueDate!) - Date.parse(a as string)) / 864e5;
  const pct = Math.max(0, Math.min(1, 1 - (useKm ? s.kmLeft! : s.daysLeft!) / total)) * 100;
  return (
    <div class="road" aria-hidden="true">
      <div class="lane"><i style={{ width: pct + '%' }} /><b style={{ left: pct + '%' }} /></div>
      <p><span>{useKm ? int(a as number) : longDate(a as string)}</span><span>{useKm ? int(s.dueKm!) : longDate(s.dueDate!)}</span></p>
    </div>
  );
}

export function PlanItem({ id }: { id: string }) {
  const d = useData(); const p = d.plans.find((x) => x.id === id);
  if (!p) return <main class="page"><Top title="Item não encontrado" to="/plano" /></main>;
  const s = status(p, d, today());
  const past = d.entries.filter((e) => e.planIds?.includes(id)).sort(byDateDesc);
  const both = s.dueKm != null && s.dueDate;
  const date = s.etaDate;
  const doneBtn = p.rule === 'uso' ? 'Registrar troca ou serviço' : 'Marcar como pago ou renovado';
  return (
    <main class="page">
      <Top title={p.name} to="/plano"><a class="link" href={`#/plano/${id}/editar`}>Editar</a></Top>
      {s.state === 'falta' ? <p class="lead">Ainda não há data ou quilometragem para calcular o próximo vencimento.</p> : <>
        <div class={`big ${s.state}`}><small>{s.state === 'vencido' ? 'Passou' : 'Faltam'}</small><strong class="num">{left(s)}</strong></div>
        <Road s={s} />
        <p class="lead">{both ? <>Vence aos {km(s.dueKm!)} ou em {longDate(s.dueDate!)}, o que vier primeiro.</> : s.dueKm != null ? <>Vence aos {km(s.dueKm)}.</> : <>Vence em {longDate(s.dueDate!)}.</>}
          {s.by === 'km' && s.kmLeft! > 0 && <> No seu ritmo, por volta de {longDate(date!)}.</>}</p>
      </>}
      <div class="actions">
        {s.state === 'falta' ? <a class="primary" href={`#/plano/${id}/editar`}>Informar última vez</a>
          : <a class="primary" href={`#/novo/${p.rule === 'uso' ? 'servico' : 'despesa'}/${id}`}>{doneBtn}</a>}
        {s.state !== 'falta' && s.state !== 'vencido' && (
          <button class="secondary" onClick={() => deliver(icsFile(id, `${p.name}: ${data.car!.name}`, date!, s.by === 'km' ? `Previsto para ${km(s.dueKm!)}. Data estimada pelo seu ritmo de uso.` : 'Vencimento anotado no Avero.'))}>
            Lembrar no calendário</button>)}
      </div>
      <section><h2>Histórico</h2>
        {past.length ? <div class="rows">{past.map((e) => <EntryRow e={e} key={e.id} />)}</div> : <p class="sub">Nenhum registro deste item ainda.</p>}</section>
    </main>
  );
}

export function PlanEdit({ id }: { id?: string }) {
  const p = data.plans.find((x) => x.id === id);
  const [name, setName] = useState(p?.name ?? '');
  const [rule, setRule] = useState<Plan['rule']>(p?.rule ?? 'uso');
  const [ek, setEk] = useState(p?.everyKm);
  const [em, setEm] = useState(p?.everyMonths ? String(p.everyMonths) : '');
  const [bk, setBk] = useState(p?.baseKm);
  const [bd, setBd] = useState(p?.baseDate ?? '');
  const [due, setDue] = useState(p?.dueDate ?? '');
  const [err, setErr] = useState('');
  const hasHistory = data.entries.some((e) => id && e.planIds?.includes(id));

  const submit = async (e: Event) => {
    e.preventDefault();
    const months = Number(em.replace(/\D/g, '')) || undefined;
    if (!name.trim()) return setErr('Dê um nome ao item.');
    if (rule === 'uso' && !ek && !months) return setErr('Informe um intervalo em km, em meses ou os dois.');
    if (rule === 'uso' && bk != null && !bd && !ek) return setErr('Este item vence por tempo. Informe a data da última vez.');
    if (rule === 'uso' && bd && bk == null && !months) return setErr('Este item vence por km. Informe a quilometragem da última vez.');
    const next: Plan = { id: p?.id ?? uid(), name: name.trim(), rule, everyMonths: months,
      ...(rule === 'uso' ? { everyKm: ek || undefined, baseKm: bk, baseDate: bd || undefined } : { dueDate: due || undefined }) };
    if (await attempt(() => save('plans', next))) { toast('Item salvo.'); p ? back('/plano') : swap('/plano/' + next.id); }
  };
  const del = async () => {
    if (!p) return;
    if (await attempt(() => remove('plans', p.id))) { leave(p.id, '/plano'); toast(`${p.name} saiu do plano.`, 'Desfazer', () => attempt(() => save('plans', p))); }
  };
  return (
    <main class="page">
      <Top title={p ? p.name : 'Novo item'} to="/plano" />
      <form onSubmit={submit} noValidate>
        {rule === 'uso' && p && !hasHistory && <fieldset class="group"><legend>Última vez</legend>
          <KmField label="Quilometragem" value={bk} set={setBk} />
          <Field label="Data" type="date" max={today()} value={bd} set={setBd} />
          <button type="button" class="quiet left" onClick={() => { setBk(currentReading(data).km); setBd(today()); }}>Não sei, contar a partir de hoje</button>
        </fieldset>}
        {rule === 'data' && <Field label="Próximo vencimento" type="date" value={due} set={setDue} />}
        <fieldset class="group"><legend>{p ? 'Item' : 'O que acompanhar'}</legend>
          <Field label="Nome" value={name} set={setName} placeholder="Correia dentada" maxLength={50} />
          {!p && <Choice label="Como vence" value={rule} set={setRule} options={[['uso', 'Por uso'], ['data', 'Em uma data']]} />}
          {rule === 'uso' && <KmField label="A cada quantos km" value={ek} set={setEk} hint="Deixe vazio se vence só por tempo." />}
          <Field label={rule === 'uso' ? 'Ou a cada quantos meses' : 'Repete a cada quantos meses'} unit="meses" inputMode="numeric" value={em} set={(v) => setEm(v.replace(/\D/g, '').slice(0, 3))}
            hint={rule === 'data' ? 'Deixe vazio se não repete.' : undefined} />
          {!p && rule === 'uso' && <><KmField label="Km da última vez (opcional)" value={bk} set={setBk} /><Field label="Data da última vez (opcional)" type="date" max={today()} value={bd} set={setBd} /></>}
        </fieldset>
        {err && <p class="error" role="alert">{err}</p>}
        <button class="primary">Salvar</button>
        {p && <button type="button" class="danger" onClick={del}>Tirar do plano</button>}
      </form>
    </main>
  );
}

/** Depois de pagar ou renovar, empurra o vencimento para o próximo ciclo. */
export const advance = (p: Plan): Plan => ({ ...p, dueDate: p.dueDate && p.everyMonths ? addMonths(p.dueDate, p.everyMonths) : undefined });
