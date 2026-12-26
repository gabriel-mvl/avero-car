import { useState } from 'preact/hooks';
import { remove, save, useData } from '../lib/store';
import { allStatus, currentReading, estimateKm } from '../lib/calc';
import { today } from '../lib/dates';
import { km } from '../lib/format';
import type { Plan } from '../lib/types';
import { Field, KmField, Top, attempt, toast } from '../ui';
import { swap } from '../router';
import { every } from './Plan';
import { isBelt } from '../lib/seeds';

/** Uma pergunta por vez, só sobre o que ainda não tem base de cálculo. */
export function Setup() {
  const d = useData();
  const [skipped, setSkipped] = useState<string[]>([]);
  const [done, setDone] = useState(0);
  const queue = allStatus(d, today()).filter((s) => s.state === 'falta' && !skipped.includes(s.plan.id)).map((s) => s.plan);
  const p = queue[0], total = done + skipped.length + queue.length;
  if (!p) return (
    <main class="page"><Top title="Tudo pronto" to="/" />
      <p class="lead">Sua linha do tempo está montada. Você pode completar ou mudar qualquer item em Carro, Fichas do carro.</p>
      <div class="actions"><button class="primary" onClick={() => swap('/linha')}>Ver linha do tempo</button></div></main>
  );
  const step = done + skipped.length;
  return (
    <main class="page">
      <Top title={p.name} to="/"><span class="count">{step + 1} de {total}</span></Top>
      <div class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${(step + 1) / total})` }} /></div>
      <Step key={p.id} p={p} ok={() => setDone(done + 1)} skip={() => setSkipped([...skipped, p.id])} />
    </main>
  );
}

function Step({ p, ok, skip }: { p: Plan; ok: () => void; skip: () => void }) {
  const d = useData(); const now = today(); const use = p.rule === 'uso';
  const [date, setDate] = useState(''); const [k, setK] = useState<number>(); const [err, setErr] = useState('');
  const guess = use && p.everyKm && date && date <= now ? estimateKm(d, date, now) : undefined;
  const store = async (next: Plan) => { if (await attempt(() => save('plans', next))) ok(); };
  const submit = (e: Event) => {
    e.preventDefault();
    if (!use) return date ? store({ ...p, dueDate: date }) : setErr('Informe a data ou toque em Pular.');
    if (!date && k == null) return setErr('Informe a data, mesmo aproximada.');
    if (!date && !p.everyKm) return setErr('Este item vence por tempo, então precisa da data.');
    if (date > now) return setErr('A data está no futuro.');
    store({ ...p, baseDate: date || undefined, baseKm: k ?? guess });
  };
  return (
    <form onSubmit={submit} noValidate>
      <p class="lead">{use ? `Quando foi a última vez? Costuma ser a cada ${every(p)}, mas confira no manual do seu carro.` : 'Quando é o próximo vencimento?'}</p>
      {use && isBelt(p.name) && <p class="sub">Se nunca trocou, informe quando o carro saiu novo e 0 km. Alguns motores usam corrente no lugar da correia: nesse caso, toque em “Não quero acompanhar isso”.</p>}
      <Field label={use ? 'Data, mesmo aproximada' : 'Vence em'} type="date" max={use ? now : undefined} value={date} set={(v) => { setDate(v); setErr(''); }} error={err || undefined} />
      {use && p.everyKm && <KmField label="Quilometragem na época (opcional)" value={k} set={setK} hint={k == null && guess != null ? `Se não souber, usaremos cerca de ${km(guess)}, pelo seu ritmo.` : undefined} />}
      <button class="primary">Salvar e continuar</button>
      <div class="pair">
        {use && <button type="button" class="secondary" onClick={() => store({ ...p, baseDate: now, baseKm: currentReading(d).km })}>Não sei, contar de hoje</button>}
        <button type="button" class="secondary" onClick={skip}>Pular</button>
      </div>
      <button type="button" class="quiet" onClick={async () => { if (await attempt(() => remove('plans', p.id))) toast(`${p.name} saiu do plano.`, 'Desfazer', () => attempt(() => save('plans', p))); }}>Não quero acompanhar isso</button>
    </form>
  );
}
