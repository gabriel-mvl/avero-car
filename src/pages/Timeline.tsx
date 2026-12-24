import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ArrowDown, ArrowUp, Paperclip, Search, X } from 'lucide-preact';
import { useData } from '../lib/store';
import { allStatus, byDateDesc, consumption, currentReading, kmPerDay, readings, type Status } from '../lib/calc';
import { fromISO, longDate, mon, shortDate, today } from '../lib/dates';
import { brl, dec1, fold, int, km } from '../lib/format';
import type { Entry } from '../lib/types';
import { Choice, H1, Odometer, lateWord, left } from '../ui';
import { toNow } from '../router';
import { titleOf } from './Entries';

export function Node({ kind, a, b, href, children, end }: { kind: string; a?: string; b?: string; href?: string; children: ComponentChildren; end?: ComponentChildren }) {
  const body = <><span class="main">{children}</span>{end && <span class="end">{end}</span>}</>;
  return (
    <li class={`node ${kind}`}>
      <span class="when">{a && <b>{a}</b>}{b && <small>{b}</small>}</span>
      <span class="dot" aria-hidden="true" />
      {href ? <a class="what" href={href}>{body}</a> : <div class="what">{body}</div>}
    </li>
  );
}

export function FutureNode({ s }: { s: Status }) {
  const d = s.etaDate!, late = s.state === 'vencido';
  return (
    <Node kind={`future ${s.state}`} href={'#/plano/' + s.plan.id} a={late ? undefined : mon(d)} b={late ? undefined : d.slice(0, 4)}
      end={<strong class={s.state}>{lateWord(s)}{left(s)}</strong>}>
      <b>{s.plan.name}</b><small>{late ? 'Venceu' : s.by === 'km' ? 'Previsto' : 'Vence'}{s.by === 'km' ? ` aos ${km(s.dueKm!)}` : ` em ${shortDate(s.dueDate!)}${s.dueDate!.slice(0, 4) === today().slice(0, 4) ? '' : ` de ${s.dueDate!.slice(0, 4)}`}`}</small>
    </Node>
  );
}

export function PastNode({ e, label = true, extra }: { e: Entry; label?: boolean; extra?: string }) {
  const minor = e.type !== 'servico' && !e.planIds?.length;
  const sub = [e.type !== 'km' && e.km != null && km(e.km), extra, e.place].filter(Boolean).join(', ');
  return (
    <Node kind={minor ? 'past minor' : 'past'} href={'#/registro/' + e.id} a={label ? String(fromISO(e.date).getDate()) : undefined} b={label ? mon(e.date) : undefined}
      end={e.type === 'km' ? km(e.km!) : e.cost ? brl(e.cost) : undefined}>
      <b>{titleOf(e)}{!!e.fileIds?.length && <Paperclip role="img" aria-label="Com anexo" />}</b>{sub && <small>{sub}</small>}
    </Node>
  );
}

type Filter = 'manutencao' | 'combustivel' | 'despesa' | 'tudo';
let kept: Filter = 'manutencao', keptQ = ''; // continua igual ao voltar de um registro

export function Timeline({ openKm }: { openKm: () => void }) {
  const d = useData(); const now = today();
  const [f, setF] = useState<Filter>(kept); const [q, setQ] = useState(keptQ); const [find, setFind] = useState(!!keptQ);
  kept = f; keptQ = q;
  const [away, setAway] = useState<'up' | 'down'>();
  const ref = useRef<HTMLLIElement>(null);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } if (q) scrollTo(0, 0); else toNow(); }, [f, q]);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => setAway(e.isIntersecting ? undefined : e.boundingClientRect.top < 0 ? 'up' : 'down'), { rootMargin: '-120px 0px -80px' });
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, []);

  const hit = (...s: (string | undefined)[]) => !q.trim() || fold(s.join(' ')).includes(fold(q.trim()));
  const all = allStatus(d, now), missing = all.filter((s) => s.state === 'falta').length;
  const future = all.filter((s) => s.state !== 'falta' && f !== 'combustivel' && (f !== 'despesa' || s.plan.rule === 'data') && hit(s.plan.name)).reverse();
  const cons = consumption(d.entries).per;
  const past = d.entries.filter((e) => (f === 'tudo' || (f === 'manutencao' ? e.type === 'servico' || !!e.planIds?.length : e.type === f)) &&
    hit(titleOf(e), e.place, e.notes, ...(e.planIds ?? []).map((i) => d.plans.find((p) => p.id === i)?.name))).sort(byDateDesc);
  const start = readings(d)[0];
  let prevDay = '', year = now.slice(0, 4);

  return (
    <main class="page line">
      <div class="sticky">
        <header class="head"><H1>Linha do tempo</H1>
          <button class="icon" aria-label={find ? 'Fechar busca' : 'Buscar'} aria-expanded={find} onClick={() => { setFind(!find); setQ(''); }}>{find ? <X /> : <Search />}</button></header>
        {find && <input class="search" type="search" autoFocus aria-label="Buscar na linha do tempo" placeholder="Peça, oficina, posto" value={q} onInput={(e) => setQ(e.currentTarget.value)} />}
        <Choice label="Mostrar" value={f} set={setF} options={[['manutencao', 'Manutenção'], ['combustivel', 'Combustível'], ['despesa', 'Despesas'], ['tudo', 'Tudo']]} />
      </div>
      <ol class="tl">
        {future.map((s) => <FutureNode s={s} key={s.plan.id} />)}
        <li class="node now" data-now ref={ref}>
          <span class="when"><b>Hoje</b></span><span class="dot" aria-hidden="true" />
          <div class="what"><button class="main" onClick={openKm} aria-label={`Hoje, ${km(currentReading(d).km)}. Atualizar quilometragem`}><Odometer value={currentReading(d).km} /><small>km, cerca de {int(kmPerDay(d, now))} por dia</small></button></div>
        </li>
        {missing > 0 && !q && f !== 'combustivel' && <Node kind="past todo" href="#/comecar"><b class="blank">Falta informar {missing === 1 ? '1 item' : `${missing} itens`}</b><small>Diga quando foi a última vez</small></Node>}
        {past.map((e) => {
          const y = e.date.slice(0, 4), brk = y !== year, label = e.date !== prevDay || brk; year = y; prevDay = e.date;
          return <>{brk && <li class="yr" key={y}><h2>{y}</h2></li>}<PastNode e={e} label={label} key={e.id} extra={cons.has(e.id) ? `${dec1(cons.get(e.id)!)} km/l` : undefined} /></>;
        })}
        {!q && <Node kind="past origin"><b>Início no Avero</b><small>{longDate(d.car!.startDate)}, {km(start ? d.car!.startKm : 0)}</small></Node>}
      </ol>
      {q && !past.length && !future.length && <p class="lead">Nada encontrado para “{q}”. {f !== 'tudo' && 'Tente em Tudo.'}</p>}
      {away && !q && <button class="to-now" onClick={() => toNow('smooth')}>{away === 'up' ? <ArrowUp /> : <ArrowDown />}Hoje</button>}
    </main>
  );
}
