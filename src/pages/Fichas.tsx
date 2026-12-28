import { useEffect, useRef } from 'preact/hooks';
import { Armchair, BatteryCharging, ChevronRight, CircleDot, Cog, Disc3, FileText, Plus, Wrench } from 'lucide-preact';
import { useData } from '../lib/store';
import { allStatus, byDateDesc, type Status } from '../lib/calc';
import { partList, partOf, partsOf } from '../lib/parts';
import { longDate, monthYear, today } from '../lib/dates';
import { brl, km } from '../lib/format';
import type { Data, PartId } from '../lib/types';
import { Top, lateWord, left } from '../ui';
import { swap } from '../router';
import { Arc, Dial, used } from '../dial';
import { doneLink } from './Home';
import { PastNode } from './Timeline';
import { every } from './Plan';

/** Alavanca de câmbio: a biblioteca de ícones não tem uma. */
const Gearshift = () => <svg class="lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5v14M12 5v14M19 5v7H5" /><circle cx="5" cy="4" r="1" /><circle cx="12" cy="4" r="1" /><circle cx="19" cy="4" r="1" /></svg>;
const icons = { motor: Cog, freios: Disc3, rodas: CircleDot, transmissao: Gearshift, eletrica: BatteryCharging, cabine: Armchair, documentos: FileText, outros: Wrench };

/** Só as partes que têm algo para mostrar, com os itens do mais urgente ao mais distante. */
function build(d: Data) {
  const all = allStatus(d, today());
  return partList.map((p) => ({
    ...p, Icon: icons[p.id], items: all.filter((s) => partOf(s.plan) === p.id),
    past: d.entries.filter((e) => partsOf(e, d.plans).includes(p.id)).sort(byDateDesc),
  })).filter((p) => p.items.length || p.past.length);
}
const next = (items: Status[]) => items.find((s) => s.state !== 'falta');

export function Fichas() {
  const d = useData(); const parts = build(d);
  return (
    <main class="page">
      <Top title="Fichas do carro" to="/linha"><a class="icon" href="#/plano/novo" aria-label="Novo item"><Plus /></a></Top>
      <div class="cards">{parts.map(({ id, name, Icon, items }, i) => {
        const s = next(items);
        return (
          <a class={`panel card ${s?.state ?? 'falta'}`} href={'#/ficha/' + id} key={id} style={{ '--i': i }}>
            <span class="mini"><Arc p={s ? used(s) : 0} n={30} state={s?.state} /><Icon aria-hidden="true" /></span>
            <b>{name}</b>
            {s ? <><strong>{lateWord(s)}{left(s)}</strong><small>{s.plan.name}</small></> : <small>{items.length ? 'Falta informar' : 'Só histórico'}</small>}
          </a>);
      })}</div>
      <div class="rows boxed"><a class="row" href="#/relatorio/manutencao"><span class="main"><b>Relatório de manutenção</b><small>PDF com a situação e o histórico</small></span><ChevronRight aria-hidden="true" /></a></div>
      {d.plans.length ? <p class="fine">Os intervalos iniciais são comuns no mercado. Confira os do manual do seu carro.</p>
        : <p class="lead">Nenhum item no plano. Toque em + para criar o primeiro.</p>}
    </main>
  );
}

export function Ficha({ id }: { id: PartId }) {
  const d = useData(); const parts = build(d);
  const at = parts.findIndex((p) => p.id === id), part = parts[at];
  const move = (to: number) => { if (parts[to] && to !== at) swap('/ficha/' + parts[to].id, to > at ? 'next' : 'prev'); };
  const step = useRef(move); step.current = move;
  const now = useRef(at); now.current = at;

  // Deslizar para o lado passa a ficha. As bordas ficam livres para o gesto de voltar do sistema.
  useEffect(() => {
    let x = 0, y = 0, t = 0, on = false;
    const down = (e: TouchEvent) => { const p = e.touches[0]; x = p.clientX; y = p.clientY; t = e.timeStamp; on = e.touches.length === 1 && x > 28 && x < innerWidth - 28 && !document.querySelector('dialog[open]'); };
    const up = (e: TouchEvent) => {
      const p = e.changedTouches[0], dx = p.clientX - x, dy = p.clientY - y;
      if (on && e.timeStamp - t < 600 && Math.abs(dx) > 56 && Math.abs(dx) > 2 * Math.abs(dy)) step.current(now.current + (dx < 0 ? 1 : -1));
      on = false;
    };
    addEventListener('touchstart', down, { passive: true }); addEventListener('touchend', up, { passive: true });
    return () => { removeEventListener('touchstart', down); removeEventListener('touchend', up); };
  }, []);

  if (!part) return <main class="page"><Top title="Ficha vazia" to="/plano" /><p class="lead">Nenhum item desta parte no plano.</p></main>;
  const s = next(part.items), missing = part.items.some((x) => x.state === 'falta');
  const total = part.past.reduce((n, e) => n + (e.cost ?? 0), 0), shared = part.past.some((e) => e.cost && partsOf(e, d.plans).length > 1);
  return (
    <main class="page">
      <div class="panel cluster ficha">
        <Top title={part.name} to="/plano"><a class="icon" href={'#/plano/novo/' + id} aria-label={`Novo item em ${part.name}`}><Plus /></a></Top>
        {s ? <section class={`next ${s.state}`}>
          <a href={'#/plano/' + s.plan.id}><Dial s={s} name={s.plan.name} />
            <p class="sub">{s.by === 'km' ? (s.kmLeft! > 0 ? `Por volta de ${monthYear(s.etaDate!)}` : `O limite era ${km(s.dueKm!)}`) : `${s.state === 'vencido' ? 'O limite era' : 'Vence em'} ${longDate(s.dueDate!)}`}</p></a>
          <a class="primary" href={doneLink(s)}>{s.plan.rule === 'uso' ? 'Marcar como feito' : 'Marcar como pago'}</a>
        </section> : <section class="next"><p class="sub">{missing ? 'Diga quando foi a última vez e o Avero calcula a próxima.' : 'Nenhum item acompanhado aqui, só o que já foi feito.'}</p>
          {missing && <a class="primary" href="#/comecar">Informar</a>}</section>}
      </div>
      {part.items.length > 0 && <section><h2>Itens acompanhados</h2><div class="rows">{part.items.map((x) => (
        <a class="row gauge" key={x.plan.id} href={'#/plano/' + x.plan.id}>
          <span class="main"><b>{x.plan.name}</b><small>{every(x.plan) ? `A cada ${every(x.plan)}` : 'Não repete'}</small></span>
          <span class={`end ${x.state}`}>{lateWord(x)}{left(x)}</span>
          <span class={`bar ${x.state}`} aria-hidden="true"><i style={{ transform: `scaleX(${x.state === 'falta' ? 0 : used(x)})` }} /></span>
        </a>))}</div></section>}
      <section><h2 class="split"><span>O que já foi feito</span>{total > 0 && <span class="sum">{brl(total)}</span>}</h2>
        {part.past.length ? <ol class="tl">{part.past.map((e) => <PastNode e={e} key={e.id} year />)}</ol> : <p class="sub">Nada anotado ainda.</p>}
        {shared && <p class="fine">O total inclui serviços que também mexeram em outras partes.</p>}</section>
      {parts.length > 1 && <nav class="tabs panel parts" aria-label="Fichas" style={{ '--n': parts.length }}>
        {parts.map(({ id: p, name, Icon, items }, i) => (
          <button key={p} aria-label={name} aria-current={i === at ? 'page' : undefined} class={next(items)?.state} onClick={() => move(i)}><Icon /></button>))}
      </nav>}
    </main>
  );
}
