// What the place lost, read straight off the ground when the shooting stops. Changes nothing in the battle.
// Every number is counted from the world at the end. The only things remembered along the way are times, and which trees burnt.
import type { Building, World } from '../sim/world';
import type { Ext } from '../sim/ext';
import type { BuildingKind } from '../sim/maps';
import { S, brief } from '../sim/maps';
import { CELL, dist } from '../sim/core';

interface St { /** houses that came down before the end, and the seconds of the first and last (-1 for none) */ fell: number; first: number; last: number; /** when the first substation came down */ sub: number; /** when the power went off (-1 while it is on), and how long earlier cuts lasted */ off: number; dark: number; /** trees that fire took */ burnt: number }

/** The places people would ask after by name, most missed first. */
const NAMED: [BuildingKind, string, string][] = [['school', 'school', 'schools'], ['church', 'church', 'churches'], ['hall', 'town hall', 'halls'], ['pavilion', 'cricket pavilion', 'pavilions'], ['station', 'railway station', 'railway stations'], ['pub', 'hotel', 'hotels'], ['brewery', 'brewery', 'breweries'], ['chippy', 'fish and chip shop', 'fish and chip shops'], ['stadium', 'grandstand', 'grandstands'], ['gym', 'gym', 'gyms'], ['bendingo', 'Ben-Dingo Bank', 'Ben-Dingo Banks'], ['commonwelf', 'Common Welf Bank', 'Common Welf Banks'], ['bigsnag', 'Big Snag', 'Big Snags'], ['servo', 'service station', 'service stations'], ['silo', 'grain silos', 'sets of grain silos'], ['tank', 'water tank', 'water tanks']];
const WORK: [BuildingKind, string, string][] = [['shop', 'shop', 'shops'], ['shed', 'industrial shed', 'industrial sheds'], ['barn', 'farm shed', 'farm sheds'], ['office', 'office block', 'office blocks']];
const SCRUB = 4, WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

const word = (n: number) => WORDS[n] ?? String(n), num = (n: number) => n.toLocaleString('en-AU');
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const area = (cells: number) => { const m = cells * CELL * CELL; return m >= 10000 ? `${(m / 10000).toFixed(1)} hectares` : `${num(m)} square metres`; };
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const gone = (L: Building[]) => L.filter(b => b.dead).length, isHouse = (b: Building) => b.kind === 'house' || b.kind === 'house2';

/** "14 of 52 houses are gone." */
function share(n: number, lost: number, one: string, many: string): string {
  if (n === 1) return `The only ${one} is ${lost ? 'gone' : 'still standing'}.`;
  if (n === 2 && lost !== 1) return `Both ${many} are ${lost ? 'gone' : 'still standing'}.`;
  if (!lost) return `All ${n} ${many} are still standing.`;
  return lost === n ? `All ${n} ${many} are gone.` : `${lost} of ${n} ${many} ${lost === 1 ? 'is' : 'are'} gone.`;
}
/** Which of a pair: they always sit across the map from each other, so a compass point is enough. */
function side(b: Building, o: Building): string { return Math.abs(b.z - o.z) >= Math.abs(b.x - o.x) ? (b.z < o.z ? 'northern' : 'southern') : b.x < o.x ? 'western' : 'eastern'; }
/** The lost ones (dead) or the ones left, as phrases, and whether the whole list reads as plural. */
function places(w: World, dead: boolean, kinds: typeof NAMED): { t: string[]; many: boolean } {
  const t: string[] = []; let n = 0;
  for (const [k, one, many] of kinds) {
    const all = w.buildings.filter(b => b.kind === k), hit = all.filter(b => b.dead === dead); if (!hit.length) continue; n += k === 'silo' ? 2 : hit.length;
    if (all.length === 1) t.push(`the ${one}`); else if (all.length === 2) t.push(hit.length === 2 ? `both ${many}` : `the ${side(hit[0], all.find(b => b !== hit[0])!)} ${one}`);
    else t.push(hit.length === all.length ? `all ${word(all.length)} ${many}` : `${word(hit.length)} of the ${word(all.length)} ${many}`);
  }
  return { t, many: n > 1 };
}
/** Where houses were hit hardest, when one part of the map plainly was. */
function worst(w: World, houses: Building[]): string {
  let best = '', rate = Math.max(0.5, gone(houses) / Math.max(1, houses.length) + 0.1);
  for (const p of w.points) { const near = houses.filter(b => p.circles.some(c => dist(b.x, b.z, c.x, c.z) < 90)), d = gone(near); if (near.length < 5 || d / near.length < rate) continue; rate = d / near.length; best = ` Around ${/^The |Street$|Hill$/.test(p.name) ? p.name.replace(/^The /, 'the ') : `the ${brief(p.name)}`} it is ${d === near.length ? `all ${d}` : `${d} of ${near.length}`}.`; }
  return best;
}
function homes(w: World, s: St): string {
  const H = w.buildings.filter(isHouse), F = w.buildings.filter(b => b.kind === 'flats'), d = gone(H), left = [...H, ...F].filter(b => !b.dead), hurt = left.filter(b => b.hp < b.max), lit = left.filter(b => b.burn > 0).length; let t = '';
  if (H.length) { t = share(H.length, d, 'house', 'houses') + worst(w, H);
    // Shells still in the air land after the end, when no hook runs, so a house missing from the tally fell then.
    if (d) { const gap = Math.round((w.endT || w.time) - s.last), when = d > s.fell ? 'after the fighting stopped' : gap < 1 ? 'as it ended' : gap <= 30 ? `${gap} second${gap === 1 ? '' : 's'} before the end` : `at ${clock(s.last)}`; t += d === 1 ? ` It went ${when}.` : s.fell ? ` The first went at ${clock(s.first)}, the last ${when}.` : ` They went ${when}.`; } }
  if (F.length) t += ` ${share(F.length, gone(F), 'block of flats', 'blocks of flats')}`;
  if (hurt.length) t += ` ${H.length && F.length ? `${hurt.length} more ${hurt.length === 1 ? 'home is' : 'homes are'}` : `${hurt.length} more ${hurt.length === 1 ? 'is' : 'are'}`} damaged${lit ? `, and ${lit === hurt.length ? (lit === 1 ? 'on fire' : 'all of them are on fire') : `${lit} of them ${lit === 1 ? 'is' : 'are'} on fire`}` : ''}.`;
  return t.trim();
}
function trees(w: World): [number, number] { let n = 0, d = 0; w.map.trees.forEach((t, i) => { if (t.k === SCRUB) return; n++; if (!w.treeAlive[i]) d++; }); return [n, d]; }
function burntCells(w: World): [number, number] { let n = 0, crop = 0; for (let i = 0; i < w.burnt.length; i++) if (w.burnt[i]) { n++; if (w.map.surf[i] === S.CROP) crop++; } return [n, crop]; }
function power(w: World, s: St): string {
  const subs = w.buildings.filter(b => b.kind === 'substation'), lost = gone(subs);
  if (w.powered) { if (s.dark > 0) return `The power was off for ${s.dark < 90 ? `${Math.round(s.dark)} seconds` : `${Math.round(s.dark / 60)} minutes`}. It is back on.`; return subs.length && !lost ? `${subs.length > 1 ? 'The substations are' : 'The substation is'} still standing and the power stayed on.` : ''; }
  if (s.off < 0) return 'The power is off.'; if (s.off < 10) return 'The power was off when this started and it is still off.';
  return s.sub === s.off ? `${subs.length > 1 ? 'A' : 'The'} substation came down at ${clock(s.off)} and the power went with it. It is still off.` : `The power went off at ${clock(s.off)}. It is still off.`;
}
function standing(w: World): string {
  const up = places(w, false, NAMED.filter(k => k[0] !== 'tank' && k[0] !== 'servo')), out: string[] = []; if (up.t.length) out.push(`${cap(list(up.t))} ${up.many ? 'are' : 'is'} still standing.`);
  for (const [k, one] of NAMED) { const all = w.buildings.filter(b => b.kind === k); if (all.length === 1 && !all[0].dead && all[0].hp < all[0].max * 0.3) out.push(`The ${one} ${k === 'silo' ? 'are' : 'is'} close to coming down.`); }
  const ok = w.buildings.filter(b => isHouse(b) && !b.dead && b.hp >= b.max).length; if (ok) out.push(`${ok} ${ok === 1 ? 'house has' : 'houses have'} no damage at all.`);
  return out.join(' ');
}
/** The ledger: a heading and a sentence or two for each. Empty ones are left out. */
function rows(w: World, s: St): [string, string][] {
  const L: [string, string][] = [], add = (k: string, t: string) => { if (t) L.push([k, t]); };
  add('Homes', homes(w, s));
  const p = places(w, true, NAMED); if (p.t.length) add('Landmarks', `${cap(list(p.t))} ${p.many ? 'are' : 'is'} gone.`);
  const job = WORK.map(([k, one, many]) => { const n = w.buildings.filter(b => b.kind === k), d = gone(n); return { d, t: !d ? '' : n.length === 1 ? `the only ${one}` : d === n.length ? `${d === 2 ? 'both' : `all ${d}`} ${many}` : `${d} of ${n.length} ${many}` }; }).filter(q => q.d);
  if (job.length) add('Work', `${cap(list(job.map(q => q.t)))} ${job.reduce((a, q) => a + q.d, 0) > 1 ? 'are' : 'is'} gone.`);
  const [n, d] = trees(w); if (n) add('Trees', d ? `${num(d)} of ${num(n)} trees ${d === 1 ? 'is' : 'are'} gone${s.burnt ? `, ${num(s.burnt)} of them to fire` : ''}.` : `All ${num(n)} trees are still up.`);
  const [b, crop] = burntCells(w), hot = w.burning.length; add('Ground', `${b ? `${cap(area(b))} burnt${crop ? (crop === b ? ', all of it crop' : `, ${b >= 625 && crop >= 32 ? (crop * CELL * CELL / 10000).toFixed(1) : area(crop)} of it crop`) : ''}.` : hot ? '' : 'None of the ground burnt.'}${hot ? ` ${area(hot)} ${b ? 'more ' : ''}still on fire.` : ''}`.trim());
  add('Power', power(w, s)); add('Still here', standing(w)); return L;
}

export const ext: Ext<St> = {
  id: 'ledger', name: 'What was lost', blurb: 'After the battle, an exact account of what the place lost and what is left.',
  state: () => ({ fell: 0, first: -1, last: -1, sub: -1, off: -1, dark: 0, burnt: 0 }),
  sim: {
    on(w, e, s) {
      if (e.t === 'tree') { if (e.how === 'burn' && w.map.trees[e.i].k !== SCRUB) s.burnt++; }
      else if (e.t === 'collapse') { const b = w.buildings[e.b]; if (isHouse(b)) { s.fell++; if (s.first < 0) s.first = w.time; s.last = w.time; } else if (b.kind === 'substation' && s.sub < 0) s.sub = w.time; }
      else if (e.t === 'power') { if (!e.on && s.off < 0) s.off = w.time; else if (e.on && s.off >= 0) { s.dark += w.time - s.off; s.off = -1; } }
    },
  },
  debrief(w, team, me, s) {
    const row = ([k, t]: [string, string]) => `<div style="display:grid;grid-template-columns:6.5em minmax(0,1fr);gap:0 1em;padding:.5em 0;border-top:1px solid var(--sh-line);align-items:baseline"><dt style="color:var(--sh-dim)">${esc(k)}</dt><dd style="font-size:1.13em;max-width:40em;text-wrap:pretty">${esc(t)}</dd></div>`;
    return [{ title: 'What was lost here', html: `<dl>${rows(w, s).map(row).join('')}</dl>`, place: 'end' }];
  },
  probe(w, s) {
    const H = w.buildings.filter(isHouse), [n, d] = trees(w), named = w.buildings.filter(b => NAMED.some(k => k[0] === b.kind));
    return { houses: H.length, housesLost: gone(H), landmarksLost: gone(named), trees: n, treesLost: d, treesBurnt: s.burnt, burntCells: burntCells(w)[0], powerOff: w.powered ? 0 : 1, rows: rows(w, s).length };
  },
};
