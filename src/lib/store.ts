import { openDB, type IDBPDatabase } from 'idb';
import { useEffect, useState } from 'preact/hooks';
import type { Car, Data, Entry, Fact, Plan, StoredFile } from './types';
import { today, toISO } from './dates';
import { SEEDS, newSeeds } from './seeds';

type Kinds = { plans: Plan; entries: Entry; facts: Fact };
let db: IDBPDatabase;
export let data: Data = { plans: [], entries: [], facts: [] };
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

let lastId = 0;
/** Ids crescentes: ordenar por id é ordenar por criação. */
export const uid = () =>
  (lastId = Math.max(Date.now(), lastId + 1)).toString(36) + Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => b.toString(36).padStart(2, '0')).join('');

export async function load() {
  db = await openDB('avero', 1, {
    upgrade(d) {
      d.createObjectStore('meta');
      for (const s of ['plans', 'entries', 'facts', 'files']) d.createObjectStore(s, { keyPath: 'id' });
    },
  });
  const [car, plans, entries, facts] = await Promise.all([
    db.get('meta', 'car'), db.getAll('plans'), db.getAll('entries'), db.getAll('facts'),
  ]);
  data = { car, plans, entries, facts };
  await grow().catch(console.error); // sem espaço para gravar, o app abre como estava
}

/** Leva itens iniciais novos a um carro já cadastrado, ou a um backup antigo. */
async function grow() {
  if (!data.car || (data.car.seeds ?? 1) >= SEEDS) return;
  const car = { ...data.car, seeds: SEEDS }, add = newSeeds(data);
  const tx = db.transaction(['meta', 'plans'], 'readwrite');
  await Promise.all([tx.objectStore('meta').put(car, 'car'), ...add.map((p) => tx.objectStore('plans').put(p)), tx.done]);
  data = { ...data, car, plans: [...data.plans, ...add] };
}

export function useData() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  return data;
}

export async function saveCar(car: Car) { await db.put('meta', car, 'car'); data = { ...data, car }; emit(); }

export async function save<K extends keyof Kinds>(kind: K, ...items: Kinds[K][]) {
  const tx = db.transaction(kind, 'readwrite');
  await Promise.all([...items.map((i) => tx.store.put(i)), tx.done]);
  const ids = new Set(items.map((i) => i.id));
  data = { ...data, [kind]: [...(data[kind] as Kinds[K][]).filter((x) => !ids.has(x.id)), ...items] };
  emit();
}

export async function remove<K extends keyof Kinds>(kind: K, id: string) {
  await db.delete(kind, id);
  data = { ...data, [kind]: (data[kind] as Kinds[K][]).filter((x) => x.id !== id) };
  emit();
}

export const getFile = (id: string): Promise<StoredFile | undefined> => db.get('files', id);
export const putFile = (f: StoredFile) => db.put('files', f);

/** Remove anexos que nenhum registro usa mais. Roda ao abrir, depois que "Desfazer" já expirou. */
export async function sweepFiles() {
  const used = new Set(data.entries.flatMap((e) => e.fileIds ?? []));
  if (data.car?.photoId) used.add(data.car.photoId);
  // Anexos de um rascunho ainda não salvo também estão em uso.
  let drafts = '';
  try { drafts = JSON.stringify(Object.entries(sessionStorage)); } catch { /* sem rascunhos */ }
  for (const id of await db.getAllKeys('files')) if (!used.has(id as string) && !drafts.includes(id as string)) await db.delete('files', id);
}

export async function prepareFile(f: File): Promise<StoredFile> {
  let blob: Blob = f;
  if (f.type.startsWith('image/')) {
    try {
      const img = await createImageBitmap(f);
      const s = Math.min(1, 1800 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); // JPEG não tem transparência
      g.drawImage(img, 0, 0, c.width, c.height);
      blob = (await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.82))) ?? f;
    } catch { /* formato que o navegador não abre: guarda o original */ }
  }
  return { id: uid(), name: f.name, type: blob.type || f.type, data: await blob.arrayBuffer() };
}

const b64 = (b: ArrayBuffer) => new Promise<string>((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok((r.result as string).split(',')[1] ?? ''); r.onerror = () => no(r.error);
  r.readAsDataURL(new Blob([b]));
});
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;

export async function exportAll(): Promise<File> {
  const files = await db.getAll('files') as StoredFile[];
  const out = { app: 'avero', version: 1, savedAt: new Date().toISOString(), ...data,
    files: await Promise.all(files.map(async (f) => ({ ...f, data: await b64(f.data) }))) };
  return new File([JSON.stringify(out)], `avero-${today()}.json`, { type: 'application/json' });
}

export type Backup = Data & { files: (Omit<StoredFile, 'data'> & { data: string })[]; savedAt: string };
export function readBackup(text: string): Backup {
  let b;
  try { b = JSON.parse(text); } catch { throw new Error('Este arquivo não é um backup do Avero.'); }
  const list = (x: unknown) => Array.isArray(x) && x.every((i) => i && typeof i.id === 'string');
  if (b?.app !== 'avero' || !b.car?.name || typeof b.car.startKm !== 'number' || Number.isNaN(Date.parse(b.savedAt)) || !['plans', 'entries', 'facts', 'files'].every((k) => list(b[k])))
    throw new Error('Este arquivo não é um backup do Avero.');
  if (b.version > 1) throw new Error('Este backup veio de uma versão mais nova. Atualize o app e tente de novo.');
  return b;
}

export async function restore(b: Backup) {
  const car: Car = { ...b.car!, lastBackup: toISO(new Date(b.savedAt)) };
  const files = b.files.map((f) => ({ ...f, data: unb64(f.data) })); // decodifica antes de apagar qualquer coisa
  const tx = db.transaction(['meta', 'plans', 'entries', 'facts', 'files'], 'readwrite');
  const all: Promise<unknown>[] = [tx.objectStore('meta').put(car, 'car')];
  for (const [k, items] of [['plans', b.plans], ['entries', b.entries], ['facts', b.facts], ['files', files]] as const) {
    all.push(tx.objectStore(k).clear());
    for (const i of items) all.push(tx.objectStore(k).put(i));
  }
  await Promise.all([...all, tx.done]);
  data = { car, plans: b.plans, entries: b.entries, facts: b.facts };
  await grow().catch(console.error);
  emit();
}

/** Compartilha (iOS, Android) ou baixa o arquivo. Devolve false se a pessoa cancelou. */
export async function deliver(file: File): Promise<boolean> {
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) return share(file);
  download(file);
  return true;
}
export async function share(file: File): Promise<boolean> {
  try { await navigator.share({ files: [file] }); return true; }
  catch (e) { if ((e as Error).name === 'AbortError') return false; }
  download(file);
  return true;
}
export function download(file: File) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
