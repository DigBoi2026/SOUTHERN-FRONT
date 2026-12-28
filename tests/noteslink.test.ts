import { describe, expect, it } from 'vitest';
import { page, type Note } from '../src/dev/link';
const store = () => { const M = new Map<string, any>(); return { M, db: { doc: (p: string) => ({ set: async (v: any) => { M.set(p, structuredClone(v)); }, update: async (v: any) => { if (!M.has(p)) throw new Error('gone'); M.set(p, { ...M.get(p), ...v }); }, delete: async () => { M.delete(p); } }), collection: (c: string) => ({ get: async () => ({ docs: [...M].filter(([k]) => k.startsWith(c + '/')).map(([k, v]) => ({ id: k.slice(c.length + 1), exists: true, data: () => v })) }) }) } }; };
const note = (id: string, text: string, at: string): Note => ({ id, at, text, hud: undefined, pins: [{ n: 1, what: 'ground at 1,2' }], ctx: { map: 'bigeast' }, recipe: { log: [1, 2] } });
describe('notes on the hosted page', () => {
  it('banks every note, sends them in one go, and shows the replies', async () => {
    const { M, db } = store(), up: string[] = [], l = page(db as any, { upload: async (b: Blob) => { up.push(b.type); return { id: 'a' + up.length }; }, delete: async (i: string) => { up.push('-' + i); } });
    await l.call('bank', { note: note('bb', 'B', '2026-01-02'), shot: 'data:image/jpeg;base64,/9j/' }); await l.call('bank', { note: note('aa', 'A', '2026-01-01') }); await l.call('bank', { note: note('cc', 'C', '2026-01-03') }); let s = await l.call('drop', { id: 'cc' }); s = await l.call('edit', { id: 'aa', text: 'A2' });
    expect(s.bank).toEqual([{ id: 'aa', text: 'A2', shot: false, pins: 1 }, { id: 'bb', text: 'B', shot: true, pins: 1 }]); expect([...M.keys()].some(k => k.startsWith('batches/'))).toBe(false); expect(up).toEqual(['image/jpeg', 'application/json', 'application/json', 'application/json', '-a4']);
    s = await l.call('send', { cover: ' all good ' }); expect(s.bank).toEqual([]); expect(M.get('batches/' + s.batch)).toMatchObject({ cover: 'all good', notes: ['aa', 'bb'], seen: false }); await expect(l.call('send', { cover: '' })).rejects.toThrow('Nothing');
    M.set('replies/1', { batch: s.batch, at: '2026-01-04', text: 'Done' }); expect((await l.call('state')).replies).toEqual([{ batch: s.batch, at: '2026-01-04', text: 'Done' }]);
  });
});
