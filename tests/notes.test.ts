import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { allowed, Store, type Note } from '../scripts/notes-link';
const note = (id: string, text: string, s: number): Note => ({ id, at: new Date(s * 1000).toISOString(), text, pins: [{ n: 1, what: 'ground at 1,2' }], ctx: { map: 'bigeast' } });
describe('in-game notes', () => {
  it('banks notes and hands them over as one batch', () => {
    const d = mkdtempSync(join(tmpdir(), 'notes-')), s = new Store(d); s.add(note('second22', 'B', 2)); s.add(note('first111', 'A', 1), 'data:image/jpeg;base64,/9j/'); s.add(note('third333', 'C', 3)); s.drop('third333'); s.edit('second22', 'B2');
    expect(s.bank().map(n => n.text)).toEqual(['A', 'B2']); expect(existsSync(join(d, 'outbox.log'))).toBe(false);
    expect(s.send('Overall fine')).toBe('batch-001'); expect(s.bank()).toEqual([]); expect(readFileSync(join(d, 'outbox.log'), 'utf8')).toBe('batch-001\n');
    const md = readFileSync(join(d, 'sent/batch-001/notes.md'), 'utf8'); expect(md.indexOf('Overall fine')).toBeLessThan(md.indexOf('## Note 1')); expect(md).toContain('first111.jpg'); expect(md).toContain('Pin 1: ground at 1,2'); expect(existsSync(join(d, 'sent/batch-001/first111.jpg'))).toBe(true);
    expect(s.state().sent).toEqual([{ name: 'batch-001', seen: false }]); expect(() => s.send('')).toThrow();
  });
  it('listens only to the game page itself', () => {
    const host = 'localhost:5199', k = { host, 'x-notes': '1' }; expect(allowed(k)).toBe(true); expect(allowed({ ...k, origin: 'http://' + host })).toBe(true);
    for (const bad of [{ host }, { ...k, origin: 'https://evil.example' }, { ...k, origin: 'null' }, { ...k, host: 'evil.example' }, { ...k, host: 'localhost.evil.example' }]) expect(allowed(bad)).toBe(false);
  });
  it('refuses ids that could point outside the folder', () => { const s = new Store(mkdtempSync(join(tmpdir(), 'notes-'))); expect(() => s.add(note('../../evil', 'x', 1))).toThrow(); expect(() => s.drop('../x')).toThrow(); });
});
