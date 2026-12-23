import { useEffect, useState } from 'preact/hooks';
import { go, useRoute } from './router';
import { useData } from './lib/store';
import { allStatus } from './lib/calc';
import { today } from './lib/dates';
import { Sheet, Toaster } from './ui';
import { Home, KmSheet } from './pages/Home';
import { Welcome } from './pages/Welcome';
import { PlanEdit, PlanItem, PlanList } from './pages/Plan';
import { EntryForm, EntryView, History } from './pages/Entries';
import { CarEdit, CarPage, FactEdit } from './pages/Car';
import type { EntryType } from './lib/types';

const tabs = [
  ['/', 'Início', 'M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z'],
  ['/plano', 'Plano', 'M12 21V3M12 5h6l2.5 2.5L18 10h-6M12 12H6l-2.5 2.5L6 17h6'],
  ['/historico', 'Histórico', 'M5 6h14M5 12h14M5 18h9'],
  ['/carro', 'Carro', 'M4 17v-4.2l2-5.3A1.6 1.6 0 0 1 7.5 6.5h9A1.6 1.6 0 0 1 18 7.5l2 5.3V17zM4 12.8h16M6 17v2M18 17v2'],
] as const;

export function App() {
  const path = useRoute();
  const d = useData();
  const [add, setAdd] = useState(false);
  const [kmOpen, setKm] = useState(false);
  const late = d.car ? allStatus(d, today()).filter((s) => s.state === 'vencido').length : 0;
  useEffect(() => { (late ? navigator.setAppBadge?.(late) : navigator.clearAppBadge?.())?.catch(() => {}); }, [late]);
  useEffect(() => { setAdd(false); setKm(false); }, [path]);

  if (!d.car) return <><Welcome /><Toaster /></>;
  const [, a, b, c] = path.split('/');
  let page;
  if (a === 'plano') page = !b ? <PlanList /> : b === 'novo' ? <PlanEdit key="novo" /> : c === 'editar' ? <PlanEdit key={b} id={b} /> : <PlanItem key={b} id={b} />;
  else if (a === 'historico') page = <History />;
  else if (a === 'novo') page = <EntryForm key={path} type={b as EntryType} planId={c} />;
  else if (a === 'registro') page = c === 'editar' ? <EntryForm key={b} id={b} /> : <EntryView key={b} id={b} />;
  else if (a === 'carro') page = !b ? <CarPage /> : b === 'editar' ? <CarEdit /> : <FactEdit key={b} id={b} />;
  else page = <Home openKm={() => setKm(true)} />;

  const isTab = tabs.some(([t]) => t === path);
  const pick = (t: string) => { setAdd(false); go('/novo/' + t); };
  return (
    <>
      {page}
      {isTab && (
        <nav class="tabs" aria-label="Principal">
          {tabs.map(([to, label, icon], i) => (
            <>
              {i === 2 && <button class="add" onClick={() => setAdd(true)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg><span>Anotar</span></button>}
              <a href={'#' + to} aria-current={path === to ? 'page' : undefined}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg><span>{label}</span>
              </a>
            </>
          ))}
        </nav>
      )}
      <Sheet open={add} close={() => setAdd(false)} title="O que você quer anotar?">
        <div class="menu">
          <button onClick={() => pick('servico')}><b>Serviço</b><span>Revisão, troca de peça, conserto</span></button>
          <button onClick={() => pick('combustivel')}><b>Abastecimento</b><span>Litros, preço e consumo</span></button>
          <button onClick={() => pick('despesa')}><b>Despesa</b><span>Imposto, seguro, lavagem, estacionamento</span></button>
          <button onClick={() => { setAdd(false); setKm(true); }}><b>Quilometragem</b><span>O número do painel agora</span></button>
        </div>
      </Sheet>
      <KmSheet open={kmOpen} close={() => setKm(false)} />
      <Toaster />
    </>
  );
}
