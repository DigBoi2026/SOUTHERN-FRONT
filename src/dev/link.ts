/** Where notes go. Three ways, the first that works: the dev server on this computer (Claude is woken at once), the hosted page's own private store, or a file to hand over. In all three, notes are banked first and leave together. */
import { saveFile } from '../save';
export interface Bank { id: string; text: string; shot: boolean; pins: number }
export interface State { mode: 'live' | 'page' | 'file'; live: boolean; bank: Bank[]; sent: { name: string; seen: boolean }[]; replies: { batch: string; at: string; text: string }[] }
export interface Note { id: string; at: string; text: string; hud?: boolean; pins: { n: number; what: string }[]; ctx: unknown; recipe: unknown }
export interface Link { mode: State['mode']; every: number; call(op: string, body?: Body): Promise<State & { batch?: string }> }
interface Body { id?: string; text?: string; cover?: string; note?: Note; shot?: string }
const card = (n: Note & { shot?: unknown }): Bank => ({ id: n.id, text: n.text, shot: !!n.shot, pins: n.pins.length }), byTime = (a: { at: string }, b: { at: string }) => a.at.localeCompare(b.at);
const name = () => 'notes-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

const server: Link = { mode: 'live', every: 3000, async call(op, body) {
  const r = await fetch('/__notes/' + op, { method: body ? 'POST' : 'GET', headers: { 'x-notes': '1' }, body: body ? JSON.stringify(body) : undefined }), v = await r.json(); if (!r.ok) throw new Error(v.error ?? 'The dev server refused'); return { ...v, mode: 'live' };
} };

// ---------------------------------------------------------------- a copy with nothing behind it: kept in the browser, sent as one file
type Kept = Note & { shot?: string; /** the file it left in. Kept until the next one goes, in case the download was lost */ out?: string };
function local(): Link {
  let last = '', mem: Map<string, Kept> | null = null, open: Promise<IDBDatabase | null> | null = null;
  const base = () => (open ??= new Promise(ok => { try { const q = indexedDB.open('sf-notes', 1); q.onupgradeneeded = () => q.result.createObjectStore('bank', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch { ok(null); } }));
  const step = async <T>(write: boolean, f: (s: IDBObjectStore) => IDBRequest, m: (b: Map<string, Kept>) => T): Promise<T> => { const d = await base(); if (!d) return m((mem ??= new Map())); return new Promise((ok, no) => { const t = d.transaction('bank', write ? 'readwrite' : 'readonly'), q = f(t.objectStore('bank')); t.oncomplete = () => ok(q.result as T); t.onerror = t.onabort = () => no(new Error('This browser could not keep the note.')); }); };
  const every = async () => (await step<Kept[]>(false, s => s.getAll(), m => [...m.values()])).sort(byTime), put = (n: Kept) => step<unknown>(true, s => s.put(n), m => m.set(n.id, n)), all = async () => (await every()).filter(n => !n.out), del = (id: string) => step<unknown>(true, s => s.delete(id), m => m.delete(id));
  return { mode: 'file', every: 0, async call(op, b) {
    let batch: string | undefined;
    if (op === 'bank') await put({ ...b!.note!, shot: b!.shot }); else if (op === 'drop') await del(b!.id!); else if (op === 'edit') { const n = (await all()).find(q => q.id === b!.id); if (n) await put({ ...n, text: b!.text! }); }
    else if (op === 'send') { const L = await all(); if (!L.length && !b!.cover?.trim()) throw new Error('Nothing to send'); batch = name(); const cover = b!.cover?.trim() ?? ''; await file(batch, cover, L) /* if this fails, everything stays banked */; for (const n of await every()) if (n.out) await del(n.id); last = cover; for (const n of L) await put({ ...n, out: batch }); }
    else if (op === 'again') { const L = (await every()).filter(n => n.out); if (L.length) await file(L[0].out!, last, L); }
    const gone = (await every()).find(n => n.out)?.out;
    return { mode: 'file', live: false, bank: (await all()).map(card), sent: gone ? [{ name: gone, seen: false }] : [], replies: [], batch };
  } };
}
const file = (batch: string, cover: string, L: Kept[]) => saveFile(`southern-front-${batch}.json`, new Blob([JSON.stringify({ game: 'Southern Front', cover, notes: L.map(({ out: _, ...n }) => n) })], { type: 'application/json' }));

// ---------------------------------------------------------------- the hosted page: its own store, which only its owner can read or write
interface Snap { id: string; exists: boolean; data(): Record<string, unknown> }
interface Db { doc(p: string): { set(v: unknown): Promise<unknown>; update(v: unknown): Promise<unknown>; delete(): Promise<unknown> }; collection(p: string): { get(): Promise<{ docs: Snap[] }> } }
interface Assets { upload(b: Blob): Promise<{ id: string }>; delete(id: string): Promise<unknown> }
type Stored = Note & { shot: string; log: string; batch: string };
const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const blob = (u: string) => { const [h, d] = u.split(','), s = atob(d), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return new Blob([b], { type: /:(.*?);/.exec(h)?.[1] ?? 'image/jpeg' }); };
export function page(db: Db, assets: Assets | null): Link {
  const read = async (c: string) => (await db.collection(c).get()).docs.map(d => ({ id: d.id, ...d.data() }) as unknown as Stored & { cover: string; seen: boolean });
  return { mode: 'page', every: 45000, async call(op, b) {
    let batch: string | undefined;
    if (op === 'bank') { const { recipe, ...n } = b!.note!, shot = b!.shot && assets ? (await assets.upload(blob(b!.shot))).id : '', log = recipe && assets ? (await assets.upload(new Blob([JSON.stringify(recipe)], { type: 'application/json' }))).id : ''; await db.doc('notes/' + n.id).set(plain({ ...n, shot, log, batch: '' })); }
    else if (op === 'edit') await db.doc('notes/' + b!.id).update({ text: b!.text });
    else if (op === 'drop') { const n = (await read('notes')).find(q => q.id === b!.id); await db.doc('notes/' + b!.id).delete(); for (const i of [n?.shot, n?.log]) if (i && assets) await assets.delete(i).catch(() => 0); }
    else if (op === 'send') { const L = (await read('notes')).filter(n => !n.batch), cover = b!.cover?.trim() ?? ''; if (!L.length && !cover) throw new Error('Nothing to send'); batch = name(); for (const n of L) await db.doc('notes/' + n.id).update({ batch }); await db.doc('batches/' + batch).set({ at: new Date().toISOString(), cover, notes: L.sort(byTime).map(n => n.id), seen: false }); }
    const [N, B, R] = await Promise.all([read('notes'), read('batches'), read('replies')]);
    return { mode: 'page', live: false, bank: N.filter(n => !n.batch).sort(byTime).map(card), sent: B.sort(byTime).map(q => ({ name: q.id, seen: !!q.seen })), replies: (R as unknown as State['replies']).sort(byTime).map(r => ({ batch: r.batch, at: r.at, text: r.text })), batch };
  } };
}

/** Finds the best way out of this copy of the game. */
export async function connect(): Promise<Link> {
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) try { await server.call('state'); return server; } catch { /* a plain file server */ }
  const C = (window as unknown as { claude?: { use?(n: string): Promise<unknown> } }).claude;
  if (C?.use) { const soon = <T>(p: Promise<T>) => Promise.race([p.catch(() => null), new Promise<null>(ok => setTimeout(() => ok(null), 70000))]), [db, assets] = await Promise.all([soon(C.use('db')), soon(C.use('assets'))]); if (db) return page(db as Db, assets as Assets | null); }
  return local();
}
