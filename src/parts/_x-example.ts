// Example plug-in feature. Files starting with _ are not loaded by the game. Copy the shape, not the idea.
// Idea: a mast lamp that blinks over every fortified point, and a count of how long points stayed fortified.
import { Geo, MAT, type Model } from '../render/kit';
import type { Ext } from '../sim/ext';
interface St { secs: [number, number]; hits: number }
const lamp = () => new Geo().mat(MAT.METAL, 0x3a3a34).cyl(0, 1.5, 0, 0.05, 0.05, 3, 'y', 6).mat(MAT.LIGHT, 0xffb050).box(0, 3.1, 0, 0.25, 0.25, 0.25);
export const budget = 400;
/** optional: extra models, viewable with check-model.ts and usable through v.model('x_lamp') */
export const models: Record<string, (r: () => number) => Model> = { x_lamp: () => ({ parts: [{ name: 'hull', geo: lamp() }] }) };
/** optional: new radio lines, sent with w.radio('x_example_up', commanderId, team, { point: 'name' }, minimumGapSeconds). own: only the commander concerned hears it */
export const radio = { x_example_up: { who: 'hq', pri: 1, own: false, calm: ['{point} has its lamp up.'], hard: ['Lamp on at {point}. Good.'] } };
/** optional: `sounds`, `loops` (same signature as a-sfx SFX and a-ambient LOOPS), `fx` (Record<string, Emitter[]>), `icons` */
export const ext: Ext<St> = {
  id: 'example', name: 'Point lamps', blurb: 'A lamp shows which points are dug in.',
  state: () => ({ secs: [0, 0], hits: 0 }),
  sim: {
    second(w, s) { for (const p of w.points) if (p.owner >= 0 && p.fort > 0) s.secs[p.owner as 0 | 1]++; },
    on(w, e, s) { if (e.t === 'fort' && e.lvl === 1) { s.hits++; const c = w.cmds.find(q => q.team === w.points[e.p].owner); if (c) w.radio('x_example_up', c.id, c.team, { point: w.points[e.p].name }, 60); } },
    damage(w, u, by, area) { return u.def.fort && area ? 0.95 : 1; },
  },
  view: {
    init(v, w) { v.mem.b = v.batch(lamp(), w.points.length); w.points.forEach((p, i) => { const c = p.circles[0]; v.mem.b.set(i, c.x, v.ground(c.x, c.z), c.z); }); v.mem.b.commit(0); v.root.add(v.mem.b.mesh); },
    frame(v, w) { let n = 0; for (const p of w.points) if (p.fort > 0) { const c = p.circles[0]; v.mem.b.set(n++, c.x, v.ground(c.x, c.z), c.z); if (Math.sin(v.time * 4) > 0.96) v.light(c.x, v.ground(c.x, c.z) + 3, c.z, 9, [2, 1.2, 0.4], 0.1); } v.mem.b.commit(n); },
  },
  hud: { tip: (w, u, s) => (u.def.fort ? `Held for ${s.secs[u.team]} s in total` : '') },
  debrief: (w, team, me, s) => [{ title: 'Dug in', lines: [`Our points stood fortified for ${Math.round(s.secs[team] / 60)} minutes, theirs for ${Math.round(s.secs[1 - team] / 60)}.`], place: 'side' }],
  probe: (w, s) => ({ secondsFortified: s.secs[0] + s.secs[1], lampsUp: s.hits }),
};
