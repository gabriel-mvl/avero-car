import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { back } from './router';
import { digits, int, isOldPlate, km, showPlate } from './lib/format';
import { daysBetween, span } from './lib/dates';
import type { Status } from './lib/calc';
import { ChevronLeft, X } from 'lucide-preact';

/* Aviso com "Desfazer" */
type Toast = { text: string; action?: string; run?: () => void; sticky?: boolean };
let push: (t: Toast) => void = () => {};
export const toast = (text: string, action?: string, run?: () => void, sticky?: boolean) => push({ text, action, run, sticky });
export function Toaster() {
  const [t, set] = useState<Toast>();
  useEffect(() => { push = set; }, []);
  useEffect(() => {
    if (!t || t.sticky) return;
    const id = setTimeout(() => set(undefined), t.action ? 7000 : 3000);
    return () => clearTimeout(id);
  }, [t]);
  return (
    <div class="toaster" role="status">
      {t && <div class="toast"><span>{t.text}</span>
        {t.action && <button onClick={() => { t.run?.(); set(undefined); }}>{t.action}</button>}</div>}
    </div>
  );
}

/** Executa algo que grava dados e avisa se o aparelho recusar (memória cheia, modo privado). */
export async function attempt(f: () => Promise<unknown>): Promise<boolean> {
  try { await f(); navigator.vibrate?.(12); return true; }
  catch (e) {
    console.error(e);
    toast((e as Error).name === 'QuotaExceededError' ? 'Sem espaço no aparelho. Nada foi salvo.' : 'Não foi possível salvar. Tente de novo.');
    return false;
  }
}

export const H1 = ({ children }: { children: ComponentChildren }) => <h1 tabIndex={-1}>{children}</h1>;

export function Top({ title, to, children }: { title: string; to: string; children?: ComponentChildren }) {
  return (
    <header class="top">
      <button class="icon" aria-label="Voltar" onClick={() => back(to)}><ChevronLeft /></button>
      {children}
      <H1>{title}</H1>
    </header>
  );
}

export function Plate({ value }: { value: string }) {
  const old = isOldPlate(value);
  return (
    <span class={old ? 'plate old' : 'plate'} role="img" aria-label={`Placa ${showPlate(value)}`}>
      {!old && <i>BRASIL</i>}<b>{showPlate(value)}</b>
    </span>
  );
}

/** Hodômetro: quando a quilometragem muda, só os dígitos que mudaram rolam. */
export function Odometer({ value }: { value: number }) {
  const s = int(value);
  return (
    <span class="odo-n" role="img" aria-label={`${s} quilômetros`}>
      {[...s].map((c, i) => c === '.' ? <span key={`p${s.length - i}`}>.</span>
        : <span class="digit" key={s.length - i}><span style={{ transform: `translateY(${-Number(c) * 10}%)` }}>{'0123456789'.split('').map((n) => <i key={n}>{n}</i>)}</span></span>)}
    </span>
  );
}

/** Quanto do intervalo já foi rodado. */
export function Progress({ s }: { s: Status }) {
  const p = progress(s);
  return p == null ? null : <div class={`bar ${s.state}`} aria-hidden="true"><i style={{ transform: `scaleX(${p})` }} /></div>;
}
export function progress(s: Status) {
  const km = s.by === 'km', from = km ? s.last?.km : s.last?.date;
  if (from == null) return undefined;
  const total = km ? s.dueKm! - (from as number) : daysBetween(from as string, s.dueDate!);
  return Math.max(0, Math.min(1, 1 - (km ? s.kmLeft! : s.daysLeft!) / total));
}

/** "passou 300 km" ou "há 12 dias", para o que já venceu. */
export const lateWord = (s: Status) => (s.state !== 'vencido' ? '' : s.by === 'km' ? 'passou ' : 'há ');

/** Quanto falta (ou quanto passou), na unidade que vence primeiro. */
export function left(s: Status) {
  if (s.state === 'falta') return 'informar';
  if (s.by === 'km') return s.kmLeft === 0 ? 'agora' : km(Math.abs(s.kmLeft!));
  return s.daysLeft === 0 ? 'hoje' : span(Math.abs(s.daysLeft!));
}

type FieldProps = {
  type?: 'text' | 'date' | 'tel'; inputMode?: 'numeric' | 'decimal'; placeholder?: string; maxLength?: number; max?: string;
  list?: string; autoCapitalize?: 'characters'; spellcheck?: boolean; autoFocus?: boolean;
  label: string; value: string; set: (v: string) => void; unit?: string; pre?: string; hint?: ComponentChildren; error?: string;
};
export function Field({ label, value, set, unit, pre, hint, error, ...rest }: FieldProps) {
  const id = useId();
  return (
    <div class={error ? 'field bad' : 'field'}>
      <label for={id}>{label}</label>
      <div class="box">
        {pre && <span class="unit pre">{pre}</span>}
        <input id={id} value={value} onInput={(e) => set(e.currentTarget.value)} autocomplete="off"
          aria-invalid={!!error} aria-describedby={hint || error ? id + 'h' : undefined} {...(rest as object)} />
        {unit && <span class="unit">{unit}</span>}
      </div>
      {(error || hint) && <p class="hint" id={id + 'h'}>{error || hint}</p>}
    </div>
  );
}

export function KmField({ value, set, ...p }: { value?: number; set: (n?: number) => void; label: string; hint?: ComponentChildren; error?: string; autoFocus?: boolean }) {
  return <Field {...p} unit="km" inputMode="numeric" value={value == null ? '' : int(value)}
    set={(v) => set(digits(v.slice(0, 11)))} />;
}

export function Area({ label, value, set }: { label: string; value: string; set: (v: string) => void }) {
  const id = useId();
  return <div class="field"><label for={id}>{label}</label>
    <div class="box"><textarea id={id} rows={3} value={value} onInput={(e) => set(e.currentTarget.value)} /></div></div>;
}

export function Choice<T extends string>({ label, options, value, set }: { label: string; options: [T, string][]; value: T; set: (v: T) => void }) {
  const name = useId();
  return (
    <fieldset class="choice"><legend>{label}</legend><div>
      {options.map(([v, l]) => (
        <label key={v}><input type="radio" name={name} checked={v === value} onChange={() => set(v)} /><span>{l}</span></label>
      ))}
    </div></fieldset>
  );
}

export function Switch({ label, checked, set }: { label: string; checked: boolean; set: (v: boolean) => void }) {
  return <label class="switch"><span>{label}</span><input type="checkbox" role="switch" checked={checked} onChange={(e) => set(e.currentTarget.checked)} /></label>;
}

export function Sheet({ open, close, title, children }: { open: boolean; close: () => void; title: string; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} class="sheet" aria-label={open ? title : undefined} onClose={close} onClick={(e) => { if (e.target === ref.current) close(); }}>
      {open && <div class="sheet-in"><header><h2>{title}</h2><button type="button" class="icon" aria-label="Fechar" onClick={close}><X /></button></header>{children}</div>}
    </dialog>
  );
}
