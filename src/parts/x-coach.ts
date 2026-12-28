// A quiet coach for a first battle. One short hint at a time under the top bar, gone once the player has done the thing, and never seen again after that.
// It only reads the world and draws text. Everything it remembers lives in h.mem (this battle) and h.store (this computer).
import type { Ext } from '../sim/ext';
import { watch } from './x-tags';
import type { Unit, World } from '../sim/world';
import type { HudApi } from '../ui/exttypes';
import { CELL, N, dist } from '../sim/core';
import { KINDS, brief } from '../sim/maps';
import { isFinal, ABILITIES, ABILITY_KEY, SUPPORT, supportAs, supportCost, UNITS, type SupportId } from '../sim/units';

/** A unit's name as this side says it. */
const nm = (id: string, k: { w: World; h: HudApi }) => { const T = k.w.cmds[k.h.me].team, d = UNITS[id]; return T ? d.enemyName : d.name; };
const READ = 13, IN = 0.4, OUT = 0.7, PRAISE = 1.1;                  // seconds a hint stays, fades in, fades out, and shows its tick
const AFTER_DONE = 5, AFTER_IGNORED = 14, REST = 80, PER_BATTLE = 2, EVER = 4; // an ignored hint waits, then stops for good

interface Up { id: string; text: string; t: number; ok: number; out: number }
interface Mem {
  begun?: boolean; done: Set<string>; ever: Record<string, number>; shown: Record<string, number>; rest: Record<string, number>;
  clk: number; wt: number; still: number; next: number; poll: number; up: Up | null; log: number; cmds: Set<string>; drops: number; inc: number; cart: boolean; /** when the last hint went away */ end: number;
  cam: { x: number; y: number; d: number; W: number } | null; zoom0: number; panned: boolean; zoomed: boolean; quiet: boolean; hold: boolean;
}
/** what a hint may look at, gathered a few times a second */
interface Look { h: HudApi; w: World; m: Mem; mine: Unit[]; ready: Unit[]; sel: Unit[] }
/** say: the words, or '' when now is not the time. *Stars* mark keys. */
interface Hint { id: string; after?: string; from?: number; done(k: Look): boolean; say(k: Look): string; /** withdraw at once when the words stop being true */ live?: boolean; /** the words follow the player through several steps, and it may be shown as often as needed */ flow?: boolean; /** nothing to do, only to know: read once is learnt */ info?: boolean; /** useful while under fire */ hot?: boolean }

const roomNear = (w: World, u: Unit) => w.buildings.some(b => !b.dead && KINDS[b.kind].cap > 0 && w.freeRoom(b) > 0 && dist(b.x, b.z, u.x, u.z) < 60);
/** the ability the hint names, picked the way the game picks it */
function fKey(k: Look): string {
  const id = k.sel.find(u => u.def.abilities.length)?.def.abilities[0]; if (!id) return '';
  const can = k.sel.some(u => { const i = u.def.abilities.indexOf(id); return i >= 0 && u.abCd[i] <= 0 && u.emp <= 0 && (u.state === 'active' || (u.state === 'garrison' && id !== 'mines')) && (id !== 'dismount' || u.cargo.length > 0); });
  return can ? `${id === 'dismount' ? 'Press *U* for' : ABILITY_KEY[id] ? `Press *${ABILITY_KEY[id]}* for` : 'Use the button for'} ${ABILITIES[id].name}. ${ABILITIES[id].desc}` : '';
}
function nextPoint(k: Look): string {
  const u = k.ready.find(q => q.def.cls !== 'air'); if (!u) return ''; let best = '', bd = Infinity;
  for (const p of k.w.points) { if (p.owner === u.team) continue; for (const c of p.circles) { const d = dist(c.x, c.z, u.x, u.z); if (d < bd) { bd = d; best = brief(p.name); } } }
  if (!best) return ''; const how = k.w.rules.capture;
  return how === 'both' ? `Hold every circle at ${best} at the same time to take it. Then you can move on.` : `Move units into the circles at ${best} to take it. ${how === 'either' ? 'Squads in buildings at the edge count too.' : 'More units take it faster.'}`;
}
function help(k: Look): string {
  const id = (Object.keys(SUPPORT) as SupportId[]).find(q => !isFinal(q) && !SUPPORT[q].shelved && k.w.supportReady(k.h.me, q) === null); if (!id) return '';
  return id === 'drone' ? `Press *Tab* for fire support. ${k.w.cmds[k.h.me].team ? 'A Shrike drone circles a spot and fires on the dearest thing it finds' : 'A recon drone shows you what is ahead'} for ${supportCost('drone', k.w.cmds[k.h.me].team)} command points.` : `Fire support is at the top right. You have the command points for: ${supportAs(id, k.w.cmds[k.h.me].team).name.toLowerCase()}.`;
}

/** near enough to a point's circles that taking it is what the player is doing */
const near = (w: World, u: Unit, r: number) => w.points.find(p => p.circles.some(c => dist(c.x, c.z, u.x, u.z) < c.r + r));
const foot = (u: Unit) => u.def.cls === 'inf' && u.state === 'active';
/** Bringing in units takes three steps, so these words follow the panel along. */
function bringIn(k: Look): string {
  const open = !!page('#h-panel .h-cart'), some = !!page('#h-panel .h-cart button'); if (open) k.m.cart = some;
  if (open && !some) return k.w.cmds[k.h.me].role === 'infantry' ? `Click *${nm('at', k)}* twice, then *${nm('manpad', k)}* once.` : 'Click two or three units to add them.';
  if (open) return 'Good. Now click *Choose landing spot* at the top of the list.';
  return k.m.cart ? 'Click open ground anywhere in your landing zone, the marked strip along your edge of the map. Later drops go to the same spot unless you click it.' : 'Press *B* to bring in your first units.';
}
function go(k: Look): string {
  const u = k.ready.find(q => q.def.cls !== 'air'); if (!u) return ''; let best = '', bd = Infinity;
  for (const p of k.w.points) for (const c of p.circles) { const d = dist(c.x, c.z, u.x, u.z); if (d < bd) { bd = d; best = brief(p.name); } }
  return k.sel.length ? `*Right-click* the ground near ${best}. Everyone selected goes together.` : `Select your units, then *right-click* the ground near ${best}.`;
}
/** a fire upwind of one of the player's ground units, close enough to reach it */
function fireNear(k: Look): string {
  const [wx, wz] = k.w.wind, l = Math.hypot(wx, wz); if (l < 0.2 || !k.w.burning.length) return ''; const L = k.ready.filter(u => u.def.cls !== 'air');
  const B = k.w.burning, step = Math.max(1, Math.floor(B.length / 60)); for (let i = 0; i < B.length; i += step) { const x = ((B[i] % N) + 0.5) * CELL, z = (Math.floor(B[i] / N) + 0.5) * CELL; if (L.some(u => { const dx = u.x - x, dz = u.z - z, d = Math.hypot(dx, dz); return d < 50 && (dx * wx + dz * wz) / l > d * 0.6; })) return 'Fire travels with the wind, the way the smoke leans. Move units out of its path.'; }
  return '';
}
const wreck = (k: Look) => k.w.list.some(v => v.state === 'disabled' && v.team === k.h.team && (v.owner === k.h.me || k.ready.some(u => u.def.repair && dist(u.x, u.z, v.x, v.z) < 120)));

// In the order a first battle needs them. The first one that fits the moment is shown.
const HINTS: Hint[] = [
  { id: 'drop', flow: true, done: k => k.mine.length > 0 || k.m.drops > 0, say: bringIn },
  { id: 'select', after: 'drop', done: k => k.sel.length > 0, say: k => (k.ready.length ? '*Drag* a box around your units to select them all, or *click* one.' : '') },
  { id: 'move', after: 'select', done: k => k.m.cmds.has('order'), say: go },
  { id: 'pan', after: 'drop', live: true, done: k => k.m.panned, say: k => (k.ready.length && !k.m.done.has('move') ? '' : '*W A S D* moves the camera. *Q* and *E* turn it.') },
  { id: 'hurt', after: 'move', hot: true, done: k => k.mine.some(u => k.w.pulling(u)), say: k => { const u = k.ready.find(q => q.state === 'active' && q.hp < q.def.hp * 0.4 && k.w.time - q.hitT < 6); return u ? `Badly hurt: ${u.def.name}. *Right-click* back toward your base to save it.` : ''; } },
  { id: 'garrison', after: 'move', hot: true, done: k => k.m.cmds.has('garrison'), say: k => (k.ready.some(u => foot(u) && roomNear(k.w, u) && (near(k.w, u, 80) || k.w.time - u.hitT < 4)) ? 'Squads die fast in the open. Select one and *right-click* a building to go inside.' : '') },
  { id: 'fire', after: 'move', hot: true, info: true, done: () => false, say: fireNear },
  { id: 'leave', after: 'garrison', info: true, done: () => false, say: k => (k.ready.some(u => u.state === 'garrison') ? 'Walls will not stop artillery. When a strike is called on you, move out at once.' : '') },
  { id: 'point', after: 'move', done: k => k.w.cmds[k.h.me].s.captures > 0, say: k => (k.w.time < 110 && !k.ready.some(u => near(k.w, u, 30)) ? '' : nextPoint(k)) },
  { id: 'fortify', after: 'point', info: true, done: () => false, say: k => (k.ready.some(u => { const p = near(k.w, u, 12); return !!p && p.owner === u.team && !p.contested && p.fort < 5; }) ? 'The longer you stay, the stronger it gets: a gun, an anti-tank launcher, an anti-air launcher, then a second gun and launcher. A repair crew digs faster.' : '') },
  { id: 'wreck', after: 'move', done: k => k.m.cmds.has('repair'), say: k => (!wreck(k) ? '' : k.ready.some(u => u.def.repair) ? 'Knocked-out vehicles can be saved. Select a repair unit and *right-click* the wreck.' : k.w.cmds[k.h.me].role === 'infantry' ? 'Knocked-out vehicles can be saved. Press *B* and bring in a Hercules.' : '') },
  { id: 'again', after: 'move', from: 90, done: k => k.m.drops > 1, say: k => { const q = k.w.cmds[k.h.me]; if (q.rp < 200 || q.incoming.length || k.mine.length > 7) return ''; return k.w.points.some(p => p.owner === q.team) ? 'Press *B* for more units. They go straight to your last landing spot. Click the spot to move it.' : q.s.losses > 0 ? 'Points from lost units come back to you. Press *B* to bring in more.' : 'You have points to spare. Press *B* to bring in more units.'; } },
  { id: 'ability', after: 'move', from: 60, live: true, done: k => k.m.cmds.has('ability') && k.mine.some(u => u.abCd.some(c => c > 0)), say: fKey },
  { id: 'support', after: 'move', from: 100, done: k => k.w.cmds[k.h.me].s.support > 0, say: help },
  { id: 'zoom', after: 'select', from: 45, done: k => k.m.zoomed, say: () => 'Roll the *mouse wheel* to zoom in close or see the whole field.' },
];

/** counts for the checker only. The simulation never sees them. */
const TALLY = new WeakMap<World, { shown: number; done: number; ignored: number; most: number }>();
const tally = (w: World) => { let q = TALLY.get(w); if (!q) TALLY.set(w, (q = { shown: 0, done: 0, ignored: 0, most: 0 })); return q; };

const page = (q: string) => (typeof document === 'undefined' ? null : document.querySelector(q));
const fresh = (h: HudApi): Mem => {
  const done = h.store.get('done2'), ever = h.store.get('ever2');
  return { begun: true, done: new Set(Array.isArray(done) ? done : []), ever: ever && typeof ever === 'object' ? { ...ever } : {}, shown: {}, rest: {}, clk: 0, wt: -1, still: 0, next: 3, poll: 0, up: null, log: 0, cmds: new Set(), drops: 0, inc: 0, cart: false, end: 0, cam: null, zoom0: 0, panned: false, zoomed: false, quiet: false, hold: false };
};

/** Did the player move or zoom the camera themselves? Watches where their own base sits on the screen, once the opening swoop has settled. */
function camera(h: HudApi, w: World, m: Mem) {
  if (m.panned && m.zoomed) return;
  const b = w.map.bases[w.cmds[h.me].team], q = h.project(b.x, w.ground(b.x, b.z), b.z), c = m.cam;
  if (!c || c.W !== h.W || Math.abs(h.camDist / c.d - 1) > 0.004) { m.cam = { x: q.x, y: q.y, d: h.camDist, W: h.W }; if (m.zoom0 && Math.max(h.camDist / m.zoom0, m.zoom0 / h.camDist) > 1.3) m.zoomed = true; return; }
  if (!m.zoom0) { if (m.clk > 2.5) m.zoom0 = h.camDist; return; }
  if (Math.hypot(q.x - c.x, q.y - c.y) > h.W * 0.12) m.panned = true;
}

function draw(h: HudApi, up: Up) {
  const a = Math.min(1, up.t / IN) * (up.out > 0 ? Math.max(0, 1 - up.out / OUT) : 1); if (a <= 0.01) return;
  const c = h.c, size = 18, y = h.top.y + 6, parts = up.text.split('*'); c.font = `600 ${size}px "Saira Condensed"`;
  const wd = parts.map(p => c.measureText(p).width), all = wd.reduce((s, v) => s + v, 0), tick = up.ok > 0 ? 24 : 0; let x = h.top.x - all / 2;
  c.globalAlpha = a * 0.72; c.fillStyle = '#14160f'; c.fillRect(x - 14 - tick, y - 16, all + 28 + tick, 32); c.globalAlpha = a; c.textBaseline = 'middle';
  if (tick) { c.strokeStyle = h.us; c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - 22, y); c.lineTo(x - 17, y + 5); c.lineTo(x - 8, y - 6); c.stroke(); }
  c.textAlign = 'left'; parts.forEach((p, i) => { if (p) h.text(p, x, y, up.ok > 0 ? '#b5ae99' : i % 2 ? '#f0d890' : '#e9e2d0', size); x += wd[i]; });
}

export const ext: Ext<Record<string, never>> = {
  id: 'coach', name: 'First battle hints', blurb: 'One short hint at a time until you have done each thing once.',
  state: () => ({}),
  hud: {
    draw(h, w, _s, dt) {
      watch(h);
      if (h.me < 0 || w.mission || w.rules.sandbox || w.over) return;
      if (!h.mem.begun) Object.assign(h.mem, fresh(h));
      const m = h.mem as Mem; if (!m.up && HINTS.every(q => m.done.has(q.id))) return;
      // the lesson clock stops while the battle is paused
      if (w.time !== m.wt) { m.wt = w.time; m.still = 0; } else m.still += dt; const step = m.still > 0.3 ? 0 : Math.min(dt, 0.1); m.clk += step;
      const q = w.cmds[h.me], inc = q.incoming.length; if (inc > m.inc) m.drops++; m.inc = inc;
      if (!m.quiet) camera(h, w, m);

      if ((m.poll -= dt) <= 0) {
        m.poll = 0.25;
        for (; m.log < w.log.length; m.log++) { const e = w.log[m.log]; if (e.c !== h.me) continue; m.cmds.add(e.cmd.k); if (e.cmd.k === 'order') m.cmds.add(e.cmd.o.k); }
        const mine = w.mine(h.me);
        // a replay or a walk round the finished battlefield is not a lesson. Replayed commands never reach the log.
        m.quiet = !!page('.h-replay') || !!page('.h-photo') || (q.human && !w.log.length && (mine.length > 0 || inc > 0));
        if (m.quiet) { m.up = null; return; }
        // warnings use the same strip of screen and always come first
        const rest = w.rules.minutes * 60 - w.time; m.hold = !!page('#h-warn')?.textContent || w.strikes.some(s => s.kind === 'nuke' && !s.done) || (rest > 112 && rest <= 121) || (rest > 54 && rest <= 61); // the last two are the calls at two minutes and one
        const k: Look = { h, w, m, mine, ready: mine.filter(u => u.state === 'active' || u.state === 'garrison'), sel: [...h.sel].map(i => w.units.get(i)).filter((u): u is Unit => !!u && u.owner === h.me && u.state !== 'dead') }, T = tally(w); let save = false;
        for (const t of HINTS) if (!m.done.has(t.id) && (!t.after || m.done.has(t.after)) && t.done(k)) { m.done.add(t.id); save = true; if (m.up?.id === t.id && !m.up.out) { m.up.ok = 0.001; T.done++; } }
        const up = m.up, now = up && HINTS.find(t => t.id === up.id)!;
        if (up && now?.flow && !up.ok && !up.out) { const t = now.say(k); if (t && t !== up.text) { up.text = t; up.t = IN; } }
        if (up && !up.ok && !up.out) {
          if (m.hold || (HINTS.find(t => t.id === up.id)?.live && HINTS.find(t => t.id === up.id)!.say(k) !== up.text)) { if (m.hold) m.up = null; else up.out = 0.001; m.next = m.clk + AFTER_DONE; m.rest[up.id] = m.clk + AFTER_IGNORED; if (up.t < 4) { m.shown[up.id]--; m.ever[up.id]--; h.store.set('ever2', m.ever); } } // cut short, so it does not count as a turn
          else if (up.t > READ && now?.info) { m.done.add(up.id); save = true; T.done++; up.out = 0.001; m.next = m.clk + AFTER_DONE; }
          else if (up.t > READ) { up.out = 0.001; T.ignored++; m.next = m.clk + (now?.flow ? AFTER_DONE : AFTER_IGNORED); m.rest[up.id] = m.clk + (now?.flow ? AFTER_DONE : REST); }
        }
        const hot = mine.some(u => w.time - u.hitT < 3);
        if (!m.up && !m.hold && m.clk > Math.min(m.next, m.end + 3)) for (const t of HINTS) {
          if (m.clk <= m.next && !t.hot) continue; // help under fire does not wait its turn
          if (m.done.has(t.id) || (t.after && !m.done.has(t.after)) || w.time < (t.from ?? 0) || (hot && !t.hot) || (m.rest[t.id] ?? 0) > m.clk || (!t.flow && ((m.shown[t.id] ?? 0) >= PER_BATTLE || (m.ever[t.id] ?? 0) >= EVER))) continue;
          const text = t.say(k); if (!text) continue;
          m.up = { id: t.id, text, t: 0, ok: 0, out: 0 }; m.shown[t.id] = (m.shown[t.id] ?? 0) + 1; m.ever[t.id] = (m.ever[t.id] ?? 0) + 1; T.shown++; T.most = Math.max(T.most, m.shown[t.id]); h.store.set('ever2', m.ever); break;
        }
        if (save) h.store.set('done2', [...m.done]);
      }

      const up = m.up; if (!up || m.quiet) return; up.t += step; m.end = m.clk;
      if (up.ok > 0 && !up.out && (up.ok += step) > PRAISE) { up.out = 0.001; m.next = m.clk + AFTER_DONE; }
      if (up.out > 0 && (up.out += step) > OUT) { m.up = null; return; }
      draw(h, up);
    },
  },
  probe: w => { const t = tally(w); return { hintsShown: t.shown, hintsLearnt: t.done, hintsIgnored: t.ignored, mostTimesOneHintShown: t.most }; },
};
