import { useEffect, useRef, useState } from 'preact/hooks';
import { useData } from '../lib/store';
import { byDateDesc, consumption, costs, monthly, range, report } from '../lib/calc';
import { addMonths, longDate, mon, monthYear, shortDate, today } from '../lib/dates';
import { about, brl, dec1, int } from '../lib/format';
import { H1 } from '../ui';
import { titleOf } from './Entries';
import { Metrics } from './Report';
import { FuelLink } from './Fuel';

/** Teto "redondo" para o eixo não encostar na maior barra. */
const ceil = (n: number) => { const p = 10 ** Math.floor(Math.log10(n)); return [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= n)!; };

export function Money() {
  const d = useData(); const now = today();
  const ms = monthly(d.entries, now); const [sel, setSel] = useState(11);
  const m = ms[sel], peak = Math.max(...ms.map((x) => x.total)), top = peak ? ceil(peak) : 0;
  const c = costs(d, now);
  const r = report(d, m.month + '-01', addMonths(m.month + '-01', 1));
  const cats = r.kinds.filter(([, v]) => v > 0);
  return (
    <main class="page">
      <div class={peak > 0 ? 'panel lead-in' : undefined}>
      <header class="head"><H1>Gastos</H1>{peak > 0 && <a class="link" href="#/relatorio">Relatório</a>}</header>
      <section class="figure" aria-live="polite"><p>{monthYear(m.month + '-01')}</p><strong>{brl(m.total)}</strong></section>
      {peak > 0 && <div class="bars" role="group" aria-label="Gasto por mês. Toque num mês para ver os detalhes.">
          <span class="grid" aria-hidden="true"><i>{brl(top).replace(',00', '')}</i></span>
          {ms.map((x, i) => (
            <button key={x.month} style={{ '--i': i }} aria-pressed={i === sel} aria-label={`${monthYear(x.month + '-01')}, ${brl(x.total)}`} title={brl(x.total)} onClick={() => setSel(i)}>
              <span><i style={{ height: `${x.total / top * 100}%` }} /></span><small>{mon(x.month + '-01').slice(0, 1).toUpperCase()}</small>
            </button>))}
        </div>}
      </div>
      {peak > 0 ? <>
        <Metrics r={r} />
        {cats.length > 0 && <dl class="rows figures">{cats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{brl(v)}</dd></div>)}</dl>}
        <section><h2>Lançamentos</h2>
          {m.list.length ? <div class="rows">{m.list.map((e) => <a class="row" key={e.id} href={'#/registro/' + e.id}><span class="main"><b>{titleOf(e)}</b><small>{[shortDate(e.date), e.place].filter(Boolean).join(', ')}</small></span><span class="end">{brl(e.cost!)}</span></a>)}</div>
            : <p class="sub">Nenhum gasto neste mês.</p>}</section>
      </> : <p class="lead">Anote um serviço, abastecimento ou despesa com valor e o resumo do ano aparece aqui.</p>}
      <Consumption />
      {c.year > 0 && <section><h2>No total</h2><dl class="rows figures"><div><dt>Últimos 12 meses</dt><dd>{brl(c.year)}</dd></div>
        {c.perKm != null && <div><dt>Custo por km rodado</dt><dd>{brl(c.perKm)}</dd></div>}</dl></section>}
    </main>
  );
}

/** Vira true quando o elemento entra na tela pela primeira vez. */
function useSeen() {
  const ref = useRef<HTMLDivElement>(null); const [seen, set] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { set(true); o.disconnect(); } }, { threshold: 0.35 });
    o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return [ref, seen] as const;
}

function Consumption() {
  const [plot, seen] = useSeen();
  const d = useData(); const { per, average } = consumption(d.entries); const reach = range(d);
  const pts = d.entries.filter((e) => per.has(e.id)).sort(byDateDesc).slice(0, 12).reverse().map((e) => ({ e, v: per.get(e.id)! }));
  const [sel, setSel] = useState<string>();
  if (!pts.length) return <section><h2>Consumo</h2><p class="sub">Aparece a partir do segundo abastecimento com tanque cheio.</p><FuelLink /></section>;
  const cur = pts.find((p) => p.e.id === sel) ?? pts.at(-1)!;
  const lo = Math.floor(Math.min(...pts.map((p) => p.v)) - 0.5), hi = Math.ceil(Math.max(...pts.map((p) => p.v)) + 0.5);
  const x = (i: number) => (i + 0.5) / pts.length * 100, y = (v: number) => (1 - (v - lo) / (hi - lo)) * 100;
  return (
    <section><h2>Consumo</h2>
      <div class="figure small" aria-live="polite"><p>{longDate(cur.e.date)}{cur.e.fuel && `, ${cur.e.fuel.toLowerCase()}`}</p><strong>{dec1(cur.v)} km/l</strong></div>
      {pts.length > 1 && <div ref={plot} class={seen ? 'plot in' : 'plot'} role="group" aria-label="Consumo por abastecimento">
        <span class="y" aria-hidden="true"><i>{int(hi)}</i><i>{int(lo)}</i></span>
        <div><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points={pts.map((p, i) => `${x(i)},${y(p.v)}`).join(' ')} /></svg>
          {pts.map((p, i) => <button key={p.e.id} style={{ left: `${x(i)}%`, width: `${100 / pts.length}%`, '--i': i }} aria-pressed={p === cur} aria-label={`${shortDate(p.e.date)}, ${dec1(p.v)} km/l`} onClick={() => setSel(p.e.id)}><i style={{ top: `${y(p.v)}%` }} /></button>)}</div>
      </div>}
      <p class="sub">Média geral de {dec1(average!)} km/l, medida de tanque cheio a tanque cheio.</p>
      {reach ? <dl class="rows figures"><div><dt>Autonomia do tanque<small>Pelo último tanque medido</small></dt><dd>{about(reach.full)}</dd></div>
        {reach.left != null && <div><dt>Ainda dá para rodar<small>Na leitura do painel de {shortDate(reach.date)}</small></dt><dd>{about(reach.left)}</dd></div>}</dl>
        : !d.car!.tank && <a class="link" href="#/carro/editar">Informar a capacidade do tanque</a>}
      <FuelLink />
    </section>
  );
}
