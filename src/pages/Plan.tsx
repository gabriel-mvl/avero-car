import { useState } from 'preact/hooks';
import { CalendarPlus, Pencil, Plus } from 'lucide-preact';
import { data, deliver, remove, save, uid, useData } from '../lib/store';
import { allStatus, byDateDesc, currentReading, status, type Status } from '../lib/calc';
import { addMonths, longDate, today } from '../lib/dates';
import { km } from '../lib/format';
import { Choice, Field, KmField, Progress, Top, attempt, lateWord, left, toast } from '../ui';
import { back, leave, swap } from '../router';
import { icsFile } from '../lib/ics';
import type { Plan } from '../lib/types';
import { FutureNode, Node, PastNode } from './Timeline';
import { doneLink } from './Home';

const months = (n: number) => (n % 12 ? `${n} ${n === 1 ? 'mês' : 'meses'}` : `${n / 12} ${n === 12 ? 'ano' : 'anos'}`);
export const every = (p: Plan) => [p.everyKm && km(p.everyKm), p.everyMonths && months(p.everyMonths)].filter(Boolean).join(' ou ');

export function PlanList() {
  const all = allStatus(useData(), today());
  const Group = ({ title, rule }: { title: string; rule: Plan['rule'] }) => {
    const l = all.filter((s) => s.plan.rule === rule);
    return l.length ? <section><h2>{title}</h2><div class="rows">{l.map((s) => (
      <a class="row" key={s.plan.id} href={'#/plano/' + s.plan.id}><span class="main"><b>{s.plan.name}</b><small>{every(s.plan) ? `A cada ${every(s.plan)}` : 'Não repete'}</small></span>
        <span class={`end ${s.state}`}>{lateWord(s)}{left(s)}</span></a>))}</div></section> : null;
  };
  return (
    <main class="page">
      <Top title="Plano de manutenção" to="/carro"><a class="icon" href="#/plano/novo" aria-label="Novo item"><Plus /></a></Top>
      {all.some((s) => s.state === 'falta') && <div class="actions"><a class="primary" href="#/comecar">Preencher o que falta</a></div>}
      <Group title="Por uso" rule="uso" /><Group title="Por data" rule="data" />
      {all.length ? <p class="fine">Os intervalos iniciais são comuns no mercado. Confira os do manual do seu carro.</p>
        : <p class="lead">Nenhum item no plano. Toque em + para criar o primeiro.</p>}
    </main>
  );
}

const dueText = (s: Status) => s.state === 'vencido' ? `O limite era ${[s.dueKm != null && km(s.dueKm), s.dueDate && longDate(s.dueDate)].filter(Boolean).join(' ou ')}.` : (s.dueKm != null && s.dueDate ? `Vence aos ${km(s.dueKm)} ou em ${longDate(s.dueDate)}, o que vier primeiro.`
  : s.dueKm != null ? `Vence aos ${km(s.dueKm)}.` : `Vence em ${longDate(s.dueDate!)}.`) + (s.by === 'km' && s.kmLeft! > 0 ? ` No seu ritmo, por volta de ${longDate(s.etaDate!)}.` : '');

export function PlanItem({ id }: { id: string }) {
  const d = useData(); const p = d.plans.find((x) => x.id === id);
  if (!p) return <main class="page"><Top title="Item não encontrado" to="/linha" /></main>;
  const s = status(p, d, today()), falta = s.state === 'falta';
  const past = d.entries.filter((e) => e.planIds?.includes(id)).sort(byDateDesc);
  const base = p.baseDate || p.baseKm != null;
  return (
    <main class="page">
      <Top title={p.name} to="/linha"><a class="icon" href={`#/plano/${id}/editar`} aria-label="Editar item"><Pencil /></a></Top>
      {falta ? <p class="lead">Falta saber quando foi a última vez para calcular a próxima.</p> : <section class={`next flat ${s.state}`}>
        <p class="amount">{s.state !== 'vencido' ? 'Faltam' : s.by === 'km' ? 'Passou' : 'Venceu há'}<strong>{left(s)}</strong></p><Progress s={s} /><p class="sub">{dueText(s)}</p></section>}
      <div class="actions">
        {falta ? <a class="primary" href={`#/plano/${id}/editar`}>Informar</a> : <a class="primary" href={doneLink(s)}>{p.rule === 'uso' ? 'Marcar como feito' : 'Marcar como pago'}</a>}
        {!falta && s.state !== 'vencido' && <button class="secondary" onClick={() => deliver(icsFile(id, `${p.name}: ${data.car!.name}`, s.etaDate!, s.by === 'km' ? `Previsto para ${km(s.dueKm!)}. Data estimada pelo seu ritmo de uso.` : 'Vencimento anotado no Avero.'))}><CalendarPlus aria-hidden="true" />Lembrar no calendário</button>}
      </div>
      <section><h2>Linha deste item</h2>
        <ol class="tl">
          {!falta && s.state !== 'vencido' && <FutureNode s={s} />}
          <Node kind="now slim" a="Hoje"><b>{km(currentReading(d).km)}</b></Node>
          {past.map((e) => <PastNode e={e} key={e.id} />)}
          {base && <Node kind="past origin"><b>Última vez informada</b><small>{[p.baseDate && longDate(p.baseDate), p.baseKm != null && km(p.baseKm)].filter(Boolean).join(', ')}</small></Node>}
          {!past.length && !base && <Node kind="past origin"><b>Nenhum registro ainda</b></Node>}
        </ol></section>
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
    const rep = Number(em.replace(/\D/g, '')) || undefined;
    if (!name.trim()) return setErr('Dê um nome ao item.');
    if (rule === 'uso' && !ek && !rep) return setErr('Informe um intervalo em km, em meses ou os dois.');
    if (rule === 'uso' && bk != null && !bd && !ek) return setErr('Este item vence por tempo. Informe a data da última vez.');
    if (rule === 'uso' && bd && bk == null && !rep) return setErr('Este item vence por km. Informe a quilometragem da última vez.');
    const next: Plan = { id: p?.id ?? uid(), name: name.trim(), rule, everyMonths: rep,
      ...(rule === 'uso' ? { everyKm: ek || undefined, baseKm: bk, baseDate: bd || undefined } : { dueDate: due || undefined }) };
    if (await attempt(() => save('plans', next))) { toast('Item salvo.'); p ? back('/plano/' + p.id) : swap('/plano/' + next.id); }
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
