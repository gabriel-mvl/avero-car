import { render } from 'preact';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource-variable/overpass/wght.css';
import './style.css';
import { App } from './App';
import { load, sweepFiles } from './lib/store';
import { toast } from './ui';

const root = document.getElementById('app')!;
load().then(() => {
  render(<App />, root);
  sweepFiles().catch(console.error);
  const update = registerSW({ onNeedRefresh: () => toast('Há uma versão nova do app.', 'Atualizar', () => update(true), true) });
}).catch((e) => {
  console.error(e);
  root.innerHTML = '<main class="page"><h1>Não foi possível abrir seus dados</h1><p>Se estiver em navegação anônima, abra o Avero em uma aba normal. Caso contrário, feche e abra o app de novo.</p></main>';
});
