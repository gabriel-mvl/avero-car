import { useState } from 'preact/hooks';
import { ChevronLeft, ChevronRight, Sheet } from 'lucide-preact';
import { deliver, useData } from '../lib/store';
import { report, reportCsv, yearReport, type Report } from '../lib/calc';
import { monthName, today } from '../lib/dates';
import { brl, dec1, km } from '../lib/format';
import { Top, attempt } from '../ui';
import { PdfActions, slug } from './Pdf';

/** As quatro medidas do período, sempre na mesma ordem e lugar. */
export function Metrics({ r }: { r: Report }) {
  const cells: [string, string | undefined][] = [
    ['Rodados', r.dist ? km(r.dist) : undefined], ['Gasto total por km', r.perKm != null ? brl(r.perKm) : undefined],
    ['Consumo', r.kmPerLiter ? `${dec1(r.kmPerLiter)} km/l` : undefined], ['Combustível por km', r.fuelPerKm != null ? brl(r.fuelPerKm) : undefined],
  ];
  return <dl class="metrics">{cells.map(([k, v]) => <div key={k}><dt>{k}</dt><dd class={v ? '' : 'none'}>{v ?? 'Sem dados'}</dd></div>)}</dl>;
}

const Kinds = ({ r }: { r: Report }) => (
  <dl class="rows figures">{r.kinds.filter(([, v]) => v > 0).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{brl(v)}</dd></div>)}</dl>
);

export function ReportPage() {
  const d = useData();
  const last = Number(today().slice(0, 4));
  const first = Math.min(last, ...d.entries.map((e) => Number(e.date.slice(0, 4))));
  const [y, setY] = useState(last);
  const all = report(d, `${y}-01-01`, `${y + 1}-01-01`), months = yearReport(d, String(y));
  const share = () => attempt(() => deliver(new File([reportCsv(months, all)], `gastos-${y}.csv`, { type: 'text/csv' })));
  return (
    <main class="page">
      <Top title="Gastos e consumo" to="/gastos" />
      <div class="stepper">
        <button class="icon" aria-label="Ano anterior" disabled={y <= first} onClick={() => setY(y - 1)}><ChevronLeft /></button>
        <strong aria-live="polite">{y}</strong>
        <button class="icon" aria-label="Próximo ano" disabled={y >= last} onClick={() => setY(y + 1)}><ChevronRight /></button>
      </div>
      {!months.length ? <p class="lead">Nenhum gasto anotado em {y}.</p> : <>
        <div class="figure"><p>Total no ano</p><strong>{brl(all.total)}</strong></div>
        <Metrics r={all} /><Kinds r={all} />
        <PdfActions name={`gastos-e-consumo-${slug(d.car!.name)}-${y}`} make={(k, f) => k.expensesPdf(d, y, today(), f)}>
          <button class="secondary" onClick={share}><Sheet aria-hidden="true" />Planilha</button></PdfActions>
        <div class="months">{months.map((m) => (
          <section class="month" key={m.month}><h2 class="split"><span>{monthName(m.month)}</span><span>{brl(m.total)}</span></h2><Metrics r={m} /><Kinds r={m} /></section>))}</div>
        <p class="fine">Os valores por km dividem o que foi pago no período pelos km rodados, estimados entre as leituras do painel e contados até a última. O consumo é medido de tanque cheio a tanque cheio, no mês em que o tanque foi completado.</p>
      </>}
    </main>
  );
}
