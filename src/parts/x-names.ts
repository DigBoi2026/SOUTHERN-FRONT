// Every unit the player buys has a name and a record. When one is gone the game stops for a breath and says who it was. Words, sound and a dip in colour only: no rule changes.
import type { Ext } from '../sim/ext';
import type { Unit } from '../sim/world';
import { SFX_KIT } from './a-sfx';

const NAMES: [string[], string[]] = [
  ['Bluey', 'Dusty', 'Snow', 'Macca', 'Tex', 'Banjo', 'Shifty', 'Lefty', 'Red Dog', 'Curly', 'Nugget', 'Smokey', 'Hawkeye', 'Sandy', 'Sparrow', 'Mulga', 'Brolga', 'Taipan', 'Jindy', 'Bandicoot', 'Wombat', 'Kelpie', 'Goanna', 'Yabby', 'Boomer', 'Thommo', 'Gidgee', 'Tassie', 'Ironbark', 'Magpie'],
  ['Augustine', 'Beatrix', 'Cordelia', 'Dorian', 'Evander', 'Florian', 'Gideon', 'Hesper', 'Isolde', 'Jasper', 'Leopold', 'Marius', 'Octavia', 'Percival', 'Quillon', 'Rosalind', 'Sebastian', 'Tiberius', 'Ursula', 'Valerian', 'Winifred', 'Ximena', 'Ysolde', 'Zephyr', 'Ambrose', 'Lucian', 'Seraphine', 'Thaddeus', 'Vesper', 'Aurelia']];
const RANK = ['', 'Seasoned', 'Veteran', 'Elite'];
interface One { name: string; id: string; since: number; owner: number; kills: number; rank: number; /** when it fell, or -1 */ fell: number; x: number; z: number }
interface St { of: Map<number, One>; n: number[] }
const counted = (u: Unit) => u.owner >= 0 && !u.free && !u.def.fort && !u.def.crew && !u.def.bomb;
export const nameOf = (s: St, u: number) => s.of.get(u)?.name ?? '';
const span = (t: number) => (t < 90 ? `${Math.max(1, Math.round(t))} seconds` : `${Math.round(t / 60)} minutes`), kills = (n: number) => (n ? `${n} kill${n > 1 ? 's' : ''}` : 'no kills');
const { Take, glide, ad, flat, LP } = SFX_KIT;
export const sounds = {
  /** the floor dropping out: one soft low hit and a held breath of nothing */
  x_loss: (sr: number, r: () => number) => { const k = new Take(sr, r, 2.4); return k.osc(0, 1.6, glide(74, 31, 0.3), ad(0.006, 0.5, 1.6)).noise(0.1, 2, LP, 0.9, flat(150), ad(0.1, 0.5, 0.9)).noise(0, 0.5, LP, 0.8, flat(260), ad(0.003, 0.1, 1)).space(0.3, 1.9, 900).out(1.3, 0.4); },
};
export const ext: Ext<St> = {
  id: 'names', name: 'Names and records', blurb: 'Your units have names and a record, and losing one is felt.',
  state: w => ({ of: new Map(), n: w.cmds.map(() => 0) }),
  sim: {
    on(w, e, s, r) {
      if (e.t === 'spawn') { const u = w.units.get(e.u); if (!u || !counted(u)) return; const L = NAMES[u.team], used = new Set([...s.of.values()].filter(o => o.owner === u.owner).map(o => o.name)); let i = r.int(L.length); for (let k = 0; k < L.length && used.has(L[i]); k++) i = (i + 1) % L.length; s.of.set(u.id, { name: L[i], id: u.def[u.team ? 'enemyName' : 'name'], since: w.time, owner: u.owner, kills: 0, rank: 0, fell: -1, x: u.x, z: u.z }); }
      else if (e.t === 'died') { const o = s.of.get(e.u), u = w.units.get(e.u); if (o && u && o.fell < 0) { o.kills = u.kills; o.rank = u.rank; o.fell = w.time; o.x = u.x; o.z = u.z; s.n[o.owner]++; } const by = s.of.get(e.by), k = w.units.get(e.by); if (by && k) by.kills = k.kills; }
      else if (e.t === 'recovered') { const o = s.of.get(e.u); if (o && o.fell >= 0) { o.fell = -1; s.n[o.owner]--; } }
    },
  },
  view: { sky(k, w, s) { const me = w.cmds.findIndex(c => c.human); if (me < 0) return; let t = 99; for (const o of s.of.values()) if (o.owner === me && o.fell >= 0) t = Math.min(t, w.time - o.fell); if (t < 2.2) { const q = Math.min(1, t * 8) * (1 - t / 2.2); k.saturation *= 1 - 0.7 * q; k.exposure *= 1 - 0.14 * q; } } },
  sound: { event(a, w, e, s) { if (e.t !== 'died' || a.me < 0) return; const o = s.of.get(e.u); if (o?.owner !== a.me) return; a.play('x_loss', 0.95, { gap: 1.5 }); a.hush(1.6); } },
  hud: {
    draw(h, w, s) {
      if (h.me < 0 || h.mapOpen) return; const c = h.c;
      // over the units themselves, when close or picked out alone
      if (h.camDist < 85 || h.sel.size === 1) for (const u of w.list) { const o = s.of.get(u.id); if (!o || u.owner !== h.me || u.state === 'dead' || u.state === 'embarked' || o.fell >= 0 || (h.camDist >= 85 && !h.sel.has(u.id))) continue; const p = h.project(u.x, u.y - 0.4, u.z); if (p.ok) h.text(o.name + (u.kills ? `  ${kills(u.kills)}` : ''), p.x, p.y + 24, '#f4e6b8', 13); }
      const L = [...s.of.values()].filter(o => o.owner === h.me && o.fell >= 0 && w.time - o.fell < 5.5).sort((p, q) => q.fell - p.fell).slice(0, 2); let y = h.top.y + 10;
      for (const o of L) { const t = w.time - o.fell; c.globalAlpha = Math.min(1, t * 5, (5.5 - t) * 1.4); c.fillStyle = 'rgba(16,14,11,.82)'; c.fillRect(h.top.x - 175, y - 6, 350, 54); c.fillStyle = '#d8462c'; c.fillRect(h.top.x - 175, y - 6, 4, 54); h.text(`${o.name} is gone`, h.top.x, y + 11, '#fff', 21); h.text(`${o.id}. ${span(o.fell - o.since)}, ${kills(o.kills)}${o.rank ? `, ${RANK[o.rank].toLowerCase()}` : ''}`, h.top.x, y + 34, '#d9cfb8', 14); c.globalAlpha = 1; y += 62; }
    },
    tip(_w, u, s) { const o = s.of.get(u.id); return o ? `${o.name}: ${kills(u.kills)}${u.rank ? `, ${RANK[u.rank].toLowerCase()}` : ''}` : ''; },
  },
  debrief(_w, _team, me, s) {
    if (me < 0) return []; const L = [...s.of.values()].filter(o => o.owner === me); if (!L.length) return []; const live = L.filter(o => o.fell < 0), best = [...L].sort((a, b) => b.kills - a.kills)[0], lost = L.filter(o => o.fell >= 0).sort((a, b) => b.kills - a.kills).slice(0, 4);
    return [{ title: 'Your people', place: 'side', lines: [`${live.length} of ${L.length} units came through.`, ...(best.kills ? [`Best record: ${best.name}, ${best.id}, ${kills(best.kills)}.`] : []), ...(lost.length ? [`Lost: ${lost.map(o => `${o.name} (${o.id}, ${span(o.fell - o.since)})`).join('; ')}.`] : ['Nobody was left behind.'])] }];
  },
  probe: (_w, s) => ({ named: s.of.size, lost: s.n.reduce((a, b) => a + b, 0), kills: [...s.of.values()].reduce((a, o) => a + o.kills, 0) }),
};
