import { Fragment } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { CarFront, ChartNoAxesColumn, Fuel, Gauge, House, Milestone, Plus, Receipt, Ticket, Wrench } from 'lucide-preact';
import { setTop } from './theme';
import { go, useRoute } from './router';
import { useData } from './lib/store';
import { allStatus } from './lib/calc';
import { today } from './lib/dates';
import { Sheet, Toaster } from './ui';
import { Home, KmSheet } from './pages/Home';
import { Welcome } from './pages/Welcome';
import { Setup } from './pages/Setup';
import { Timeline } from './pages/Timeline';
import { ReportPage } from './pages/Report';
import { Money } from './pages/Money';
import { Ficha, Fichas } from './pages/Fichas';
import { FuelPage } from './pages/Fuel';
import { MaintenanceReport } from './pages/Pdf';
import { PlanEdit, PlanItem } from './pages/Plan';
import { EntryForm, EntryView } from './pages/Entries';
import { CarEdit, CarPage, FactEdit } from './pages/Car';
import type { EntryType, PartId } from './lib/types';

const tabs = [['/', 'Início', House], ['/linha', 'Linha', Milestone], ['/gastos', 'Gastos', ChartNoAxesColumn], ['/carro', 'Carro', CarFront]] as const;
const kinds = [['servico', 'Serviço', 'Revisão, troca de peça, conserto', Wrench], ['combustivel', 'Abastecimento', 'Litros, preço e consumo', Fuel],
  ['pedagio', 'Pedágio', 'Valor e praça', Ticket],
  ['despesa', 'Despesa', 'IPVA, seguro, lavagem, estacionamento', Receipt]] as const;

export function App() {
  const path = useRoute();
  const d = useData();
  const [add, setAdd] = useState(false);
  const [kmOpen, setKm] = useState(false);
  const late = d.car ? allStatus(d, today()).filter((s) => s.state === 'vencido').length : 0;
  useEffect(() => { (late ? navigator.setAppBadge?.(late) : navigator.clearAppBadge?.())?.catch(() => {}); }, [late]);
  useEffect(() => { setAdd(false); setKm(false); }, [path]);
  useEffect(() => setTop(!d.car || ['/', '/gastos', '/carro'].includes(path) || path.startsWith('/ficha/')), [path, !d.car]);

  if (!d.car) return <><Welcome /><Toaster /></>;
  const [, a, b, c] = path.split('/');
  const openKm = () => setKm(true);
  let page;
  if (a === 'plano') page = !b ? <Fichas /> : b === 'novo' ? <PlanEdit key="novo" part={c} /> : c === 'editar' ? <PlanEdit key={b} id={b} /> : <PlanItem key={b} id={b} />;
  else if (a === 'ficha') page = <Ficha id={b as PartId} />;
  else if (a === 'linha' || a === 'historico') page = <Timeline openKm={openKm} />;
  else if (a === 'gastos') page = <Money />;
  else if (a === 'combustivel') page = <FuelPage />;
  else if (a === 'relatorio') page = b === 'manutencao' ? <MaintenanceReport /> : <ReportPage />;
  else if (a === 'comecar') page = <Setup />;
  else if (a === 'novo') page = <EntryForm key={path} type={b as EntryType | 'pedagio'} planId={c} />;
  else if (a === 'registro') page = c === 'editar' ? <EntryForm key={b} id={b} /> : <EntryView key={b} id={b} />;
  else if (a === 'carro') page = !b ? <CarPage /> : b === 'editar' ? <CarEdit /> : <FactEdit key={b} id={b} />;
  else page = <Home openKm={openKm} />;

  const isTab = tabs.some(([t]) => t === path) || a === 'historico';
  return (
    <>
      {page}
      {isTab && (
        <nav class="tabs panel" aria-label="Principal">
          {tabs.map(([to, label, Icon], i) => (
            <Fragment key={to}>
              {i === 2 && <button class="add" aria-label="Anotar" onClick={() => setAdd(true)}><span><Plus /></span></button>}
              <a href={'#' + to} aria-current={path === to ? 'page' : undefined}><Icon /><span>{label}</span></a>
            </Fragment>
          ))}
        </nav>
      )}
      <Sheet open={add} close={() => setAdd(false)} title="Anotar">
        <div class="menu">
          {kinds.map(([t, label, text, Icon]) => (
            <button key={t} onClick={() => { setAdd(false); go('/novo/' + t); }}><Icon /><span><b>{label}</b><small>{text}</small></span></button>))}
          <button onClick={() => { setAdd(false); setKm(true); }}><Gauge /><span><b>Quilometragem</b><small>O número do painel agora</small></span></button>
        </div>
      </Sheet>
      <KmSheet open={kmOpen} close={() => setKm(false)} />
      <Toaster />
    </>
  );
}
