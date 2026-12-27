// Claude's end of the in-game notes.  wait: block until a batch arrives, print it, exit.  reply <batch> <text>: answer inside the game.
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const D = process.env.NOTES_DIR ?? 'notes', [op, batch, ...rest] = process.argv.slice(2), lines = f => (existsSync(join(D, f)) ? readFileSync(join(D, f), 'utf8').split('\n').filter(Boolean) : []);
mkdirSync(D, { recursive: true });
if (op === 'reply') appendFileSync(join(D, 'replies.jsonl'), JSON.stringify({ batch, at: new Date().toISOString(), text: rest.join(' ') }) + '\n');
else if (op === 'wait') {
  const beat = join(D, '.listening'), bye = () => rmSync(beat, { force: true }); for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => { bye(); process.exit(0); });
  for (;;) {
    const seen = new Set(lines('seen.log')), fresh = lines('outbox.log').filter(b => !seen.has(b));
    if (fresh.length) { for (const b of fresh) { appendFileSync(join(D, 'seen.log'), b + '\n'); console.log(`New notes from the game: ${join(D, 'sent', b, 'notes.md')}`); } bye(); break; }
    writeFileSync(beat, String(Date.now())); await new Promise(r => setTimeout(r, 1000));
  }
} else { console.error('usage: notes.mjs wait | reply <batch> <text>'); process.exit(1); }
