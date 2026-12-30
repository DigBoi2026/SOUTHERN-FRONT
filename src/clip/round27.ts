// What is new in round 27.
import type { Scene, Stage } from './main'; import type { Unit } from '../sim/world';
export const music = 0.5; export const voice = 1;
let L: Unit[] = [], n = 0; const quiet = (s: Stage) => { (s.g as any).mus = 1e9; }, X = 1190, Z = 1738;
const plain = (s: Stage) => { s.g.w!.rules.sandbox = false; const c = s.w.cmds[s.g.me]; c.role = 'armour'; c.rp = 1400; c.cp = 4; }, mine = (s: Stage) => s.w.mine(s.g.me), pick = (s: Stage) => { s.g.sel.clear(); for (const u of mine(s)) if (u.state === 'active') s.g.sel.add(u.id); };
export const scenes: Scene[] = [
  { title: 'Deploy during the countdown', sub: 'Pick units, click where they land, and they come down straight away', sec: 11, ui: true, async setup(s) { s.g.audio.silence(); plain(s); s.g.hud.strip = false; s.g.hud.panel = 'buy'; s.g.hud.cart = []; s.cam(X, Z + 6, 112, 0); s.g.say('', 0); await s.run(0.3); s.g.w!.left = 520; n = 0; },
    each(s, t) { quiet(s); s.cam(X, Z + 6 - 6 * t, 112 - 34 * t, 0); if (n === 0 && t > 0.06) { n = 1; s.g.hud.cart = ['boxer', 'ute']; } if (n === 1 && t > 0.16) { n = 2; s.g.cmd({ k: 'buy', units: ['boxer', 'ute'], x: X, z: Z }); s.g.lastDrop = [X, Z]; s.g.hud.cart = []; s.g.hud.panel = ''; } } },
  { title: 'Form up at the line', sub: 'Give orders now. Nobody crosses until the clock runs out', sec: 10, ui: true, async setup(s) { await s.run(4); pick(s); s.g.cmd({ k: 'order', ids: [...s.g.sel], o: { k: 'move', x: 1474, z: 1030 } }); await s.run(4); s.g.w!.left = 92; s.cam(X, Z - 45, 95, 0.25); }, each(s, t) { quiet(s); const u = mine(s)[0]; if (t > 0.5 && u) s.cam(u.x, Math.min(Z - 45, u.z - 5), 95 + 15 * t, 0.25); } },
  { title: 'Four even points', sub: 'Footy Field, Main Street, brewery, fish shop: all on the middle line', sec: 7, async setup(s) { s.g.sel.clear(); s.cam(470, 1040, 210, 0); await s.run(0.5); }, each(s, t) { quiet(s); s.cam(470 + 1310 * t, 1040, 210, 0); } },
  { title: 'The brewery', sub: 'Moved into the old brickworks, east of Main Street', sec: 5, async setup(s) { s.cam(1474, 1034, 150, 0.2); L = [s.put('rifle', 0, 1448, 1034), s.put('boxer', 0, 1474, 1062)]; await s.run(1); }, each(s, t) { quiet(s); s.cam(1474, 1034, 150 - 35 * t, 0.2 + 0.35 * t); } },
  { title: 'The fish and chip shop', sub: 'Now off Boundary Road, near the eastern hills', sec: 5, async setup(s) { L.push(s.put('abrams', 1, 1778, 975), s.put('boxer', 1, 1806, 996)); s.cam(1778, 1002, 140, -0.2); await s.run(1); }, each(s, t) { quiet(s); s.cam(1778, 1002, 140 - 35 * t, -0.2 - 0.3 * t); } },
];
