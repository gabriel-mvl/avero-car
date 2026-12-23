import { useEffect, useState } from 'preact/hooks';
import { data, save, uid, useData } from '../lib/store';
import { allStatus, byDateDesc, consumption, costs, currentReading, type Status } from '../lib/calc';
import { ago, span, today } from '../lib/dates';
import { brl, dec1, int, km } from '../lib/format';
import { KmField, Plate, Sheet, attempt, toast } from '../ui';
import { EntryRow } from './Entries';
import { byId, FactRow } from './Car';

/** Distância até vencer, na unidade que chega primeiro. */
export function left(s: Status) {
  if (s.state === 'falta') return 'informar';
  const v = s.by === 'km' ? s.kmLeft! : s.daysLeft!;
  if (s.by === 'km') return v === 0 ? 'agora' : km(Math.abs(v));
  return v === 0 ? 'hoje' : span(Math.abs(v));
}

export function Home({ openKm }: { openKm: () => void }) {
  const d = useData(); const now = today();
  const all = allStatus(d, now);
  const late = all.filter((s) => s.state === 'vencido');
  const next = all.filter((s) => s.state === 'perto' || s.state === 'ok').slice(0, 4);
  const missing = all.filter((s) => s.state === 'falta').length;
  const r = currentReading(d);
  const c = costs(d, now);
  const avg = consumption(d.entries).average;
  const recent = [...d.entries].filter((e) => e.type !== 'km').sort(byDateDesc).slice(0, 3);
  const pinned = d.facts.filter((f) => f.pinned && f.value).sort(byId);

  return (
    <main class="page">
      <header class="car-head"><h1>{d.car!.name}</h1>{d.car!.plate && <Plate value={d.car!.plate} />}</header>

      <button class="odo" onClick={openKm}>
        <span class="odo-n">{int(r.km)}<small>km</small></span>
        <span class="odo-u">Atualizar<small>{ago(r.date)}</small></span>
      </button>

      {late.length > 0 && (
        <section class="warn" aria-label="Vencidos">
          {late.map((s) => (
            <a href={'#/plano/' + s.plan.id} key={s.plan.id}><span>{s.plan.name}</span>
              <span class="num">{left(s) === 'agora' ? 'agora' : `passou ${left(s)}`}</span></a>
          ))}
        </section>
      )}

      {next.length > 0 ? (
        <section class="sign" aria-label="Próximos">
          {next.map((s) => (
            <a class="sign-line" href={'#/plano/' + s.plan.id} key={s.plan.id}><span>{s.plan.name}</span><span class="num">{left(s)}</span></a>
          ))}
        </section>
      ) : late.length === 0 && (
        <a class="sign empty" href="#/plano"><strong>Quando foi a última troca de óleo?</strong>
          <span>Informe a última vez de cada item e as próximas manutenções aparecem nesta placa.</span></a>
      )}
      {missing > 0 && next.length + late.length > 0 && (
        <a class="note" href="#/plano">{missing === 1 ? 'Falta informar 1 item do plano' : `Falta informar ${missing} itens do plano`}</a>
      )}

      {pinned.length > 0 && <section><h2>À mão</h2><div class="rows">{pinned.map((f) => <FactRow f={f} key={f.id} />)}</div></section>}

      <section><h2>Uso</h2>
        <dl class="rows figures">
          <div><dt>Gasto neste mês</dt><dd>{brl(c.month)}</dd></div>
          <div><dt>Últimos 12 meses</dt><dd>{brl(c.year)}</dd></div>
          {c.perKm != null && <div><dt>Custo por km rodado</dt><dd>{brl(c.perKm)}</dd></div>}
          {avg && <div><dt>Consumo médio</dt><dd>{dec1(avg)} km/l</dd></div>}
        </dl>
      </section>

      {recent.length > 0 && <section><h2>Últimos registros</h2><div class="rows">{recent.map((e) => <EntryRow e={e} key={e.id} />)}</div>
        <a class="note" href="#/historico">Ver histórico completo</a></section>}
    </main>
  );
}

export function KmSheet({ open, close }: { open: boolean; close: () => void }) {
  const cur = currentReading(data);
  const [v, set] = useState<number>();
  useEffect(() => { if (open) set(undefined); }, [open]);
  const diff = v != null ? v - cur.km : 0;
  const submit = async (e: Event) => {
    e.preventDefault();
    if (v == null) return;
    if (await attempt(() => save('entries', { id: uid(), type: 'km', date: today(), km: v }))) { close(); toast('Quilometragem atualizada.'); }
  };
  return (
    <Sheet open={open} close={close} title="Quilometragem no painel">
      <form onSubmit={submit}>
        <KmField label={`Última leitura: ${km(cur.km)}, ${ago(cur.date)}`} value={v} set={set} autoFocus
          hint={v == null ? undefined : diff < 0 && String(v).length >= String(cur.km).length ? 'É menor que a última leitura. Confira antes de salvar.'
            : diff > 5000 ? `São ${km(diff)} desde a última leitura. Confira antes de salvar.` : undefined} />
        <button class="primary" disabled={v == null}>Salvar</button>
      </form>
    </Sheet>
  );
}
