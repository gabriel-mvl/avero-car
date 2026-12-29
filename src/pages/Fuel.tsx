import { useState } from 'preact/hooks';
import { ChevronRight } from 'lucide-preact';
import { useData } from '../lib/store';
import { RULE, ethanolOrGas, lastPrice, recent } from '../lib/calc';
import { longDate } from '../lib/dates';
import { brl, dec1, dec2, parsePrice } from '../lib/format';
import { Field, Top } from '../ui';

/** Atalho para a comparação. Some para quem só usa diesel ou GNV. */
export function FuelLink() {
  const { entries } = useData(), used = entries.filter((e) => e.type === 'combustivel' && e.fuel);
  if (used.length && !used.some((e) => e.fuel === 'Etanol' || e.fuel === 'Gasolina')) return null;
  const e = recent(entries, 'Etanol'), g = recent(entries, 'Gasolina');
  return (
    <div class="rows boxed"><a class="row" href="#/combustivel"><span class="main"><b>Etanol ou gasolina?</b>
      <small>{e && g ? `Etanol ${dec1(e.perLiter)} km/l, gasolina ${dec1(g.perLiter)} km/l` : 'Compare os preços antes de abastecer'}</small></span><ChevronRight aria-hidden="true" /></a></div>
  );
}

export function FuelPage() {
  const { entries } = useData();
  const e = recent(entries, 'Etanol'), g = recent(entries, 'Gasolina');
  const start = (fuel: string) => { const p = lastPrice(entries, fuel); return p ? dec2(p) : ''; };
  const [pe, setPe] = useState(() => start('Etanol')); const [pg, setPg] = useState(() => start('Gasolina'));
  const [typed, setTyped] = useState(false); // antes disso, os preços são os da última compra
  const type = (set: (v: string) => void) => (v: string) => { set(v); setTyped(true); };
  const tidy = (v: string, set: (v: string) => void) => () => { if (/^\d{3,4}$/.test(v.trim())) set(String(parsePrice(v)).replace('.', ',')); };
  const e0 = parsePrice(pe), g0 = parsePrice(pg), r = e0 && g0 ? ethanolOrGas({ e: e0, g: g0 }, { e: e?.perLiter, g: g?.perLiter }) : undefined;
  const save = r?.costE && r.costG ? Math.abs(r.costE - r.costG) * 100 : undefined;
  const top = Math.max(e?.perLiter ?? 0, g?.perLiter ?? 0);
  const measured = !!(e && g), odd = measured && (e.perLiter / g.perLiter < 0.55 || e.perLiter / g.perLiter > 0.9);
  const Bar = ({ name, v }: { name: string; v: typeof e }) => (
    <div class="fuel"><p><b>{name}</b><strong class={v ? '' : 'none'}>{v ? `${dec1(v.perLiter)} km/l` : 'Sem dados'}</strong></p>
      <span class="bar" aria-hidden="true"><i style={{ transform: `scaleX(${v ? v.perLiter / top : 0})` }} /></span>
      <small>{v ? (v.tanks === 1 ? `1 tanque, completado em ${longDate(v.date)}` : `Últimos ${v.tanks} tanques, até ${longDate(v.date)}`) : 'Rode um tanque cheio e complete de novo para medir.'}</small></div>
  );
  return (
    <main class="page">
      <Top title="Etanol ou gasolina?" to="/" />
      <div class="prices">
        <Field label="Etanol, por litro" pre="R$" inputMode="decimal" value={pe} set={type(setPe)} onBlur={tidy(pe, setPe)} />
        <Field label="Gasolina, por litro" pre="R$" inputMode="decimal" value={pg} set={type(setPg)} onBlur={tidy(pg, setPg)} />
      </div>
      <section class="panel verdict" aria-live="polite">
        {!r ? <><h2>Qual compensa hoje?</h2><p class="sub">Digite os dois preços da bomba.</p></> : <>
          <p class="sub">{r.best === 'igual' ? 'Custam quase o mesmo por km' : typed ? 'Mais vantajoso' : 'Com os últimos preços que você pagou'}</p>
          <strong>{r.best === 'igual' ? 'Tanto faz' : r.best}</strong>
          {save != null && r.best !== 'igual' && <p>Você economiza cerca de {brl(save)} a cada 100 km.</p>}
          {r.costE && r.costG ? <dl class="metrics"><div><dt>Etanol, por km</dt><dd>{brl(r.costE)}</dd></div><div><dt>Gasolina, por km</dt><dd>{brl(r.costG)}</dd></div></dl> : null}
          <p class="sub">Com a gasolina a {brl(g0!)}, o etanol compensa abaixo de {brl(r.limit)}.</p></>}
      </section>
      <section><h2>Consumo do seu carro</h2>
        <Bar name="Etanol" v={e} /><Bar name="Gasolina" v={g} />
        <p class="sub">{measured ? `Com etanol, seu carro roda ${Math.round(e.perLiter / g.perLiter * 100)}% do que roda com gasolina.${odd ? ' Isso foge do comum, que fica perto de 70%. Confira se faltou anotar algum abastecimento.' : ''}`
          : `Enquanto não há consumo medido com ${e ? 'gasolina' : g ? 'etanol' : 'os dois'}, a conta usa a regra geral: o etanol rende cerca de ${Math.round(RULE * 100)}% da gasolina.`}</p>
      </section>
      <p class="fine">Os preços começam com os últimos que você pagou. O consumo vem dos três tanques mais recentes de cada combustível, de tanque cheio a tanque cheio. Se sobrou bastante do outro combustível no tanque, a medida fica um pouco misturada.</p>
    </main>
  );
}
