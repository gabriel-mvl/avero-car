import type { Status } from './lib/calc';
import { addMonths, daysBetween, shortMonth, today } from './lib/dates';
import { int } from './lib/format';
import { left, progress } from './ui';

let lit = false; // os traços acendem em sequência uma vez por abertura, como um painel ao dar partida
const N = 60, SWEEP = 240;
const at = (deg: number, r: number) => { const a = (deg - 90) * Math.PI / 180; return [150 + r * Math.cos(a), 150 + r * Math.sin(a)].map((n) => n.toFixed(2)); };

/** Quanto do intervalo já foi usado, num arco de traços. No centro, o que falta. */
export function Dial({ s, name }: { s: Status; name?: string }) {
  const late = s.state === 'vencido', byKm = s.by === 'km';
  // Vencimentos sem data anterior (IPVA, seguro) são lidos numa janela de um ano.
  const p = late ? 1 : progress(s) ?? Math.max(0, Math.min(1, 1 - s.daysLeft! / daysBetween(today(), addMonths(today(), 12))));
  const n = Math.max(1, Math.round(p * N)), first = !lit;
  lit = true;
  const [value, unit] = left(s).split(/\s/);
  const from = byKm ? s.last?.km : s.last?.date;
  const note = !unit ? (late ? 'vencido' : 'é a hora') : late ? (byKm ? 'km além do limite' : `${unit} de atraso`) : byKm ? 'km restantes' : `${unit} ${unit.endsWith('s') ? 'restantes' : 'restante'}`;
  return (
    <div class={`dial ${s.state}${first ? ' start' : ''}`}>
      <svg viewBox="0 0 300 226" aria-hidden="true">
        {Array.from({ length: N + 1 }, (_, i) => {
          const deg = -SWEEP / 2 + i * SWEEP / N, big = i % 10 === 0;
          const [x1, y1] = at(deg, 146), [x2, y2] = at(deg, i === n ? 120 : big ? 124 : 131);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} class={i === n ? 'tip' : i < n ? 'on' : undefined} style={{ '--i': i }} />;
        })}
      </svg>
      <div class={name ? 'read named' : 'read'}><p><strong class={value.length > 5 ? 'long' : undefined}>{value}</strong><span>{note}</span></p>{name && <h2>{name}</h2>}</div>
      <div class="ends" aria-hidden="true">
        <span>{from == null ? '' : byKm ? int(from as number) : shortMonth(from as string)}</span>
        <span>{byKm ? int(s.dueKm!) : shortMonth(s.dueDate!)}</span>
      </div>
    </div>
  );
}
