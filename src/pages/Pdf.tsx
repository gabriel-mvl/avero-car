import { useEffect, useState } from 'preact/hooks';
import { Download, Share } from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { download, share, useData } from '../lib/store';
import { currentReading } from '../lib/calc';
import { today } from '../lib/dates';
import { brl, fold, int, km } from '../lib/format';
import { Choice, Switch, Top, attempt } from '../ui';
import { servicesIn, type Period } from '../lib/services';

const load = () => import('../pdf');
type Kit = Awaited<ReturnType<typeof load>>;
const canShare = () => { try { return !!navigator.canShare?.({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] }); } catch { return false; } };
export const slug = (s: string) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Gera o PDF só ao tocar, mas deixa tudo carregado antes: o iOS só abre "Compartilhar" logo após o toque. */
export function PdfActions({ name, make, children }: { name: string; make: (k: Kit, f: Awaited<ReturnType<Kit['fonts']>>) => ArrayBuffer; children?: ComponentChildren }) {
  const [busy, setBusy] = useState(false);
  useEffect(() => { load().then((k) => k.fonts()).catch(() => {}); }, []);
  const run = (out: (f: File) => unknown) => async () => {
    setBusy(true);
    await attempt(async () => { const k = await load(); await out(new File([make(k, await k.fonts())], `${name}.pdf`, { type: 'application/pdf' })); });
    setBusy(false);
  };
  const shares = canShare();
  return (
    <div class="actions">
      <button class="primary" disabled={busy} onClick={run(download)}><Download aria-hidden="true" />Baixar PDF</button>
      {(shares || children) && <div class={shares && children ? 'pair' : undefined}>
        {shares && <button class="secondary" disabled={busy} onClick={run(share)}><Share aria-hidden="true" />Compartilhar</button>}{children}</div>}
    </div>
  );
}

export function MaintenanceReport() {
  const d = useData(), now = today();
  const [period, setPeriod] = useState<Period>('tudo');
  const [values, setValues] = useState(true); const [plate, setPlate] = useState(true);
  const list = servicesIn(d, period, now), total = list.reduce((n, e) => n + (e.cost ?? 0), 0);
  return (
    <main class="page">
      <Top title="Relatório de manutenção" to="/plano" />
      <p class="lead">Um PDF com a situação de cada item e todos os serviços feitos. Serve para levar à oficina ou mostrar a quem vai comprar o carro.</p>
      <section class="opts"><Choice label="Período dos serviços" value={period} set={setPeriod} options={[['tudo', 'Tudo'], ['12m', '12 meses'], ['ano', now.slice(0, 4)]]} />
      <Switch label="Mostrar valores" checked={values} set={setValues} />
      {d.car!.plate && <Switch label="Mostrar a placa" checked={plate} set={setPlate} />}</section>
      <dl class="rows figures"><div><dt>Quilometragem atual</dt><dd>{km(currentReading(d).km)}</dd></div>
        <div><dt>Serviços no período</dt><dd>{int(list.length)}</dd></div>{values && <div><dt>Total no período</dt><dd>{brl(total)}</dd></div>}</dl>
      <PdfActions name={`manutencao-${slug(d.car!.name)}-${now}`} make={(k, f) => k.maintenancePdf(d, { period, values, plate, now }, f)} />
    </main>
  );
}
