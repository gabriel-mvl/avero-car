import { useEffect, useState } from 'preact/hooks';
import { ChevronRight } from 'lucide-preact';
import { data, save, uid, useData } from '../lib/store';
import { allStatus, costs, currentReading, lastTank, range, type Status } from '../lib/calc';
import { addMonths, ago, daysBetween, longDate, mon, monthName, monthYear, today } from '../lib/dates';
import { about, brl, dec1, km } from '../lib/format';
import { H1, KmField, Odometer, Plate, Sheet, attempt, lateWord, left, toast } from '../ui';
import { Dial } from '../dial';
import { FuelLink } from './Fuel';
import { FactRow, byId, usePhoto } from './Car';

export const doneLink = (s: Status) => `#/novo/${s.plan.rule === 'uso' ? 'servico' : 'despesa'}/${s.plan.id}`;

/** Régua dos próximos 12 meses. É um resumo visual: a lista logo abaixo diz o mesmo em texto. */
function YearAhead({ list, now }: { list: Status[]; now: string }) {
  const total = daysBetween(now, addMonths(now, 12));
  const marks = [0, 3, 6, 9, 12].map((m) => mon(addMonths(now, m)));
  const inside = list.filter((s) => s.eta <= total);
  return (
    <div class="year" aria-hidden="true">
      <div class="axis">{Array.from({ length: 13 }, (_, i) => <i key={i} style={{ left: `${i / 12 * 100}%` }} />)}
        {inside.map((s) => <b key={s.plan.id} class={s.state} style={{ left: `${Math.max(0, s.eta) / total * 100}%` }} />)}</div>
      <p>{marks.map((m, i) => <span key={i}>{i ? m : 'hoje'}</span>)}</p>
    </div>
  );
}

/** O que o último tanque completo mostrou, e quanto isso ainda rende. */
function Autonomy({ now }: { now: string }) {
  const d = useData(), t = lastTank(d.entries), reach = range(d), read = currentReading(d).date;
  const head = <h2 class="split"><span>Autonomia</span><a class="link" href={t ? '#/gastos' : '#/novo/combustivel'}>{t ? 'Ver consumo' : 'Anotar'}</a></h2>;
  if (!t) return <section>{head}<p class="sub">{d.entries.some((e) => e.type === 'combustivel' && e.full) ? 'Falta mais um abastecimento com tanque cheio para medir o consumo.' : 'Anote dois abastecimentos com tanque cheio e o consumo aparece aqui.'}</p><FuelLink /></section>;
  const unit = t.fuel === 'GNV' ? 'km/m³' : 'km/l', pct = Math.round(Math.abs(t.change ?? 0) * 100);
  const word = t.change == null ? '' : !pct ? 'Igual à sua média' : `${pct}% ${t.change > 0 ? 'acima' : 'abaixo'} da sua média`;
  // Com leitura antiga o tanque já mudou: o que resta só aparece se ela tiver até 3 dias.
  const fresh = daysBetween(read, now) <= 3;
  return (
    <section>{head}
      <div class="figure small"><p>Tanque completado em {longDate(t.date)}</p><strong>{dec1(t.perLiter)} {unit}</strong></div>
      {word && <p class="sub">{word}{t.fuel && ` com ${t.fuel === 'GNV' ? t.fuel : t.fuel.toLowerCase()}`}, de {dec1(t.average!)} {unit}.{pct >= 35 && ' Confira se faltou anotar algum abastecimento.'}</p>}
      {reach ? <dl class="metrics"><div><dt>Tanque cheio roda</dt><dd>{about(reach.full)}</dd></div>
        <div><dt>Ainda roda cerca de</dt><dd class={fresh && reach.left != null ? '' : 'none'}>{!fresh ? 'Atualize o km' : reach.left != null ? about(reach.left) : 'Sem dados'}</dd></div></dl>
        : !d.car!.tank && <a class="link" href="#/carro/editar">Informar a capacidade do tanque</a>}
      <FuelLink />
    </section>
  );
}

export function Home({ openKm }: { openKm: () => void }) {
  const d = useData(); const now = today(); const car = d.car!;
  const all = allStatus(d, now); const known = all.filter((s) => s.state !== 'falta');
  const focus = known[0], rest = known.slice(1, 4);
  const missing = all.length - known.length;
  const r = currentReading(d); const c = costs(d, now);
  const pinned = d.facts.filter((f) => f.pinned && f.value).sort(byId);
  const photo = usePhoto(car.photoId);

  return (
    <main class="page home">
      <div class="panel cluster">
        <div class={car.photoId ? 'cover' : undefined}>
          {photo && <img src={photo} alt={`Foto do ${car.name}`} />}
          <header class="head"><H1>{car.name}</H1>{car.plate && <Plate value={car.plate} />}</header>
          <button class="odo" onClick={openKm} aria-label={`${km(r.km)}, atualizado ${ago(r.date)}. Atualizar quilometragem`}>
            <span><Odometer value={r.km} /><small>km, {ago(r.date)}</small></span><span class="pill">Atualizar</span>
          </button>
        </div>
        {focus ? (
          <section class={`next ${focus.state}`}>
            <a href={'#/plano/' + focus.plan.id}>
              <Dial s={focus} name={focus.plan.name} />
              <p class="sub">{focus.by === 'km' ? (focus.kmLeft! > 0 ? `Por volta de ${monthYear(focus.etaDate!)}` : `O limite era ${km(focus.dueKm!)}`) : `${focus.state === 'vencido' ? 'O limite era' : 'Vence em'} ${longDate(focus.dueDate!)}`}</p>
            </a>
            <a class="primary" href={doneLink(focus)}>{focus.plan.rule === 'uso' ? 'Marcar como feito' : 'Marcar como pago'}</a>
          </section>
        ) : (
          <section class="next"><h2>Quando foi a última troca de óleo?</h2>
            <p class="sub">Responda sobre cada item e o Avero monta a linha do tempo do seu carro.</p>
            <a class="primary" href="#/comecar">Montar minha linha</a></section>
        )}
      </div>

      <Autonomy now={now} />

      {rest.length > 0 && (
        <section><h2 class="split"><span>Próximos 12 meses</span><a class="link" href="#/plano">Ver fichas</a></h2>
          <YearAhead list={known} now={now} />
          <div class="rows">{rest.map((s) => (
            <a class="row" key={s.plan.id} href={'#/plano/' + s.plan.id}><span class="main"><b>{s.plan.name}</b></span>
              <span class={`end ${s.state}`}>{lateWord(s)}{left(s)}</span></a>))}</div>
        </section>
      )}
      {missing > 0 && focus && <a class="ask" href="#/comecar"><span>Falta informar {missing === 1 ? '1 item' : `${missing} itens`} do plano</span><ChevronRight aria-hidden="true" /></a>}

      {pinned.length > 0 && <section><h2>À mão</h2><div class="rows">{pinned.map((f) => <FactRow f={f} key={f.id} />)}</div></section>}

      <section><a class="duo" href="#/gastos">
        <span><small>Gastos de {monthName(now)}</small><strong>{brl(c.month)}</strong></span>
        <span><small>Últimos 12 meses</small><strong>{brl(c.year)}</strong></span></a></section>
    </main>
  );
}

export function KmSheet({ open, close }: { open: boolean; close: () => void }) {
  const cur = currentReading(data);
  const [v, set] = useState<number>();
  const [tried, setTried] = useState(false);
  useEffect(() => { if (open) { set(undefined); setTried(false); } }, [open]);
  const diff = v != null ? v - cur.km : 0;
  const submit = async (e: Event) => {
    e.preventDefault(); setTried(true);
    if (v == null) return;
    close();
    if (await attempt(() => save('entries', { id: uid(), type: 'km', date: today(), km: v }))) toast('Quilometragem atualizada.');
  };
  return (
    <Sheet open={open} close={close} title="Quilometragem">
      <form onSubmit={submit} noValidate>
        <KmField label="Número no painel agora" value={v} set={set} autoFocus error={tried && v == null ? 'Digite o número que aparece no painel.' : undefined}
          hint={v != null && diff < 0 && String(v).length >= String(cur.km).length ? 'É menor que a última leitura. Confira antes de salvar.'
            : diff > 5000 ? `São ${km(diff)} desde a última leitura. Confira antes de salvar.` : `Última leitura: ${km(cur.km)}, ${ago(cur.date)}`} />
        <button class="primary">Salvar</button>
      </form>
    </Sheet>
  );
}
