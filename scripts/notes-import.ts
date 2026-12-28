// usage: npx vite-node scripts/notes-import.ts <southern-front-notes-....json>   Turns a notes file saved by a downloaded copy of the game into a batch, as if it had been sent here.
import { readFileSync } from 'node:fs';
import { Store, type Note } from './notes-link';
const f = JSON.parse(readFileSync(process.argv[2], 'utf8')) as { game: string; cover: string; notes: (Note & { shot?: string })[] }; if (f.game !== 'Southern Front' || !Array.isArray(f.notes)) throw new Error('Not a notes file from the game');
const s = new Store(process.env.NOTES_DIR ?? 'notes'); if (s.bank().length) throw new Error('Notes are still banked here. Send those first.'); for (const { shot, ...n } of f.notes) s.add(n, typeof shot === 'string' ? shot : undefined); console.log('notes/sent/' + s.send(String(f.cover ?? '')));
