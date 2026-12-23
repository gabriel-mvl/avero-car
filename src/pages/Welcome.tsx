import { useRef, useState } from 'preact/hooks';
import { save, saveCar, readBackup, restore } from '../lib/store';
import { seedFacts, seedPlans } from '../lib/seeds';
import { today } from '../lib/dates';
import { normPlate } from '../lib/format';
import { Field, KmField, Plate, attempt, toast } from '../ui';
import { go } from '../router';

export function Welcome() {
  const [name, setName] = useState('');
  const [plate, setPlate] = useState('');
  const [km, setKm] = useState<number>();
  const [tried, setTried] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const submit = async (e: Event) => {
    e.preventDefault(); setTried(true);
    if (!name.trim() || km == null) return;
    await attempt(async () => {
      await save('plans', ...seedPlans());
      await save('facts', ...seedFacts());
      await saveCar({ name: name.trim(), plate, startKm: km, startDate: today() });
      navigator.storage?.persist?.().catch(() => {});
      go('/plano');
    });
  };
  const load = async (f?: File) => {
    if (!f) return;
    try { await restore(readBackup(await f.text())); go('/'); toast('Backup restaurado.'); }
    catch (e) { toast((e as Error).message); }
  };

  return (
    <main class="page welcome">
      <div class="sign"><p class="sign-line"><span>Avero</span><span aria-hidden="true">↑</span></p></div>
      <h1>Vamos começar pelo seu carro</h1>
      <p class="lead">Com a quilometragem de hoje, o Avero calcula quando cada manutenção vence.</p>
      <form onSubmit={submit} noValidate>
        <Field label="Modelo ou apelido" value={name} set={setName} placeholder="Onix 1.0" maxLength={40}
          error={tried && !name.trim() ? 'Escreva como você chama o carro.' : undefined} />
        <Field label="Placa (opcional)" value={plate} set={(v) => setPlate(normPlate(v))} placeholder="ABC1D23"
          autoCapitalize="characters" spellcheck={false} hint={plate.length === 7 && <Plate value={plate} />} />
        <KmField label="Quilometragem no painel" value={km} set={setKm} error={tried && km == null ? 'Informe o número que aparece no painel.' : undefined} />
        <button class="primary">Começar</button>
      </form>
      <button class="quiet" onClick={() => file.current!.click()}>Já uso o Avero, restaurar backup</button>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => load(e.currentTarget.files?.[0])} />
      <p class="fine">Tudo fica guardado só neste aparelho. Não há conta nem servidor.</p>
    </main>
  );
}
