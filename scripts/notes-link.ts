/** Dev server only: keeps notes written inside the game in `notes/`, and hands them to the Claude session as one batch. */
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { IncomingMessage } from 'node:http';
import type { Plugin } from 'vite';

export interface Note { id: string; at: string; text: string; shot?: boolean; hud?: boolean; pins: { n: number; what: string }[]; ctx: Record<string, unknown>; recipe?: unknown }
const MAX = 16e6, ID = /^[a-z0-9]{6,20}$/;
const read = (q: IncomingMessage) => new Promise<string>((ok, no) => { let n = 0; const L: Buffer[] = []; q.on('data', (b: Buffer) => { n += b.length; if (n > MAX) { no(new Error('Note is too large')); q.destroy(); } else L.push(b); }); q.on('end', () => ok(Buffer.concat(L).toString('utf8'))); q.on('error', no); });

/** True only for the game's own page on this computer. */
export function allowed(h: Record<string, string | string[] | undefined>): boolean { const host = String(h.host ?? ''); return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) && h['x-notes'] === '1' && (!h.origin || h.origin === 'http://' + host); }

/** The batch as a brief: the player's words first, then what the game was doing. */
export function brief(name: string, cover: string, notes: Note[]): string {
  const o = [`# ${name}`, '', `${notes.length} note${notes.length === 1 ? '' : 's'}, sent together from inside the game.`, ''];
  if (cover) o.push('## Overall', '', cover, '');
  notes.forEach((n, i) => {
    o.push(`## Note ${i + 1}`, '', n.text || '(no words, screenshot only)', '');
    if (n.shot) o.push(`Screenshot: ${n.id}.jpg${n.hud === false ? ' (menus and panels could not be captured)' : ''}`);
    for (const p of n.pins) o.push(`- Pin ${p.n}: ${p.what}`);
    o.push('', '```json', JSON.stringify(n.ctx, null, 1), '```', '');
  });
  return o.join('\n');
}

export class Store {
  constructor(public dir: string) { for (const d of ['bank', 'sent']) mkdirSync(join(dir, d), { recursive: true }); }
  private bankDir = () => join(this.dir, 'bank');
  bank(): Note[] { return readdirSync(this.bankDir()).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(join(this.bankDir(), f), 'utf8')) as Note).sort((a, b) => a.at.localeCompare(b.at)); }
  add(n: Note, shot?: string) {
    if (!ID.test(n.id)) throw new Error('Bad note id'); const m = shot && /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(shot);
    n.shot = !!m; if (m) writeFileSync(join(this.bankDir(), n.id + '.jpg'), Buffer.from(m[1], 'base64')); writeFileSync(join(this.bankDir(), n.id + '.json'), JSON.stringify(n));
  }
  edit(id: string, text: string) { if (!ID.test(id)) throw new Error('Bad note id'); const f = join(this.bankDir(), id + '.json'), n = JSON.parse(readFileSync(f, 'utf8')); n.text = text; writeFileSync(f, JSON.stringify(n)); }
  drop(id: string) { if (!ID.test(id)) throw new Error('Bad note id'); for (const x of ['.json', '.jpg']) rmSync(join(this.bankDir(), id + x), { force: true }); }
  /** Moves everything banked into one numbered batch. The line in outbox.log goes last, so a batch is complete before anyone reads it. */
  send(cover: string): string {
    const L = this.bank(); if (!L.length && !cover) throw new Error('Nothing to send');
    const name = 'batch-' + String(Math.max(0, ...readdirSync(join(this.dir, 'sent')).map(f => +(/^batch-(\d+)$/.exec(f)?.[1] ?? 0))) + 1).padStart(3, '0'), to = join(this.dir, 'sent', name); mkdirSync(to);
    writeFileSync(join(to, 'notes.md'), brief(name, cover, L)); writeFileSync(join(to, 'recipes.json'), JSON.stringify(L.map(n => ({ id: n.id, recipe: n.recipe ?? null }))));
    for (const n of L) for (const x of ['.json', '.jpg']) if (existsSync(join(this.bankDir(), n.id + x))) renameSync(join(this.bankDir(), n.id + x), join(to, n.id + x));
    appendFileSync(join(this.dir, 'outbox.log'), name + '\n'); return name;
  }
  private lines(f: string) { const p = join(this.dir, f); return existsSync(p) ? readFileSync(p, 'utf8').split('\n').filter(Boolean) : []; }
  state() {
    const seen = new Set(this.lines('seen.log')); let live = false; try { live = Date.now() - statSync(join(this.dir, '.listening')).mtimeMs < 8000; } catch { /* nobody listening */ }
    return { live, bank: this.bank().map(n => ({ id: n.id, text: n.text, shot: !!n.shot, pins: n.pins.length })), sent: this.lines('outbox.log').map(b => ({ name: b, seen: seen.has(b) })), replies: this.lines('replies.jsonl').map(l => JSON.parse(l) as { batch: string; at: string; text: string }) };
  }
}

export function notesLink(dir = 'notes'): Plugin {
  return { name: 'notes-link', apply: 'serve', configureServer(sv) {
    const st = new Store(join(sv.config.root, dir));
    sv.middlewares.use('/__notes', (q, r) => { void (async () => {
      const out = (code: number, v: unknown) => { r.statusCode = code; r.setHeader('content-type', 'application/json'); r.setHeader('cache-control', 'no-store'); r.end(JSON.stringify(v)); };
      try {
        // Only the game's own page may use this. Otherwise any site open in the browser could write to the chat.
        if (!allowed(q.headers)) return out(403, { error: 'Not allowed' });
        const op = (q.url ?? '/').split('?')[0]; if (q.method === 'GET' && op === '/state') return out(200, st.state());
        if (q.method !== 'POST') return out(405, { error: 'Not supported' }); const b = JSON.parse(await read(q)); let batch: string | undefined;
        if (op === '/bank') st.add(b.note, b.shot); else if (op === '/edit') st.edit(b.id, String(b.text)); else if (op === '/drop') st.drop(b.id); else if (op === '/send') batch = st.send(String(b.cover ?? '').trim()); else return out(404, { error: 'Not found' });
        out(200, { ...st.state(), batch });
      } catch (e) { out(400, { error: (e as Error).message }); }
    })(); });
  } };
}
