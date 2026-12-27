// The servo is open. Park a vehicle beside a service station whose nearest point your side holds and it slowly patches up, tops up and rearms.
// It is a counter meal, not a cooked one: under a third of an engineer squad's pace, never past 80 %, and nobody serves you while you are being shot at.
// The mark is the OPEN sign on the canopy: green for ours, orange for theirs, dark when nobody is serving. Damage or burn the place and it shuts for good.
import { Geo, MAT } from '../render/kit';
import type { Ext } from '../sim/ext';
import { GOOD, tag } from './x-tags';
import type { Building, Unit, World } from '../sim/world';
import { dist } from '../sim/core';

/** metres from the middle of the building; the building itself fills the inner 6 to 9 */ const REACH = 24;
/** a servo further than this from every point belongs to nobody */ const NEAR = 180;
/** hit points a second (engineers do 12) and the share of full health it stops at */ const PATCH = 3.5, CAP = 0.8;
/** extra seconds taken off cooldowns each second: half as fast again (a resupply truck doubles artillery) */ const REARM = 0.5;
/** seconds without being hit before anyone comes out to the pumps */ const QUIET = 6;

interface Servo { b: number; p: number; shut: boolean }
interface St { servos: Servo[]; /** unit id to the time its service runs until */ until: Map<number, number>; visits: [number, number]; healed: [number, number]; rearmed: number; lost: number }

const holder = (w: World, q: Servo): -1 | 0 | 1 => (q.shut ? -1 : w.points[q.p].owner);
const intact = (b: Building) => !b.dead && b.burn <= 0 && b.hp >= b.max * 0.45;
const served = (w: World, u: Unit, s: St) => (s.until.get(u.id) ?? -1) > w.time;
const at = (w: World, q: Servo, u: Unit) => { const b = w.buildings[q.b]; return dist(b.x, b.z, u.x, u.z); };
/** height the building is drawn at: slabs settle into a slope */
const floor = (w: World, b: Building) => { const [ew, ed] = b.rot % 2 ? [b.d, b.w] : [b.w, b.d], c = w.ground(b.x, b.z); let y = c; for (const i of [-1, 1]) for (const j of [-1, 1]) y = Math.min(y, w.ground(b.x + (i * ew) / 2, b.z + (j * ed) / 2)); return Math.max(y, c - 0.8); };
const busy = (u: Unit) => u.artyCd > 0 || u.abCd.some(c => c > 0);

// ---- the sign: 6.4 m wide, standing on the front edge of the canopy so it reads from the air and from the road
const LETTERS: [number, number, number, number][][] = [   // strokes as x, y, w, h in a 1 x 1.3 cell
  [[-0.4, 0, 0.2, 1.3], [0.4, 0, 0.2, 1.3], [0, 0.55, 0.6, 0.2], [0, -0.55, 0.6, 0.2]],
  [[-0.4, 0, 0.2, 1.3], [0.05, 0.55, 0.7, 0.2], [0.05, -0.02, 0.7, 0.2], [0.4, 0.265, 0.2, 0.37]],
  [[-0.4, 0, 0.2, 1.3], [0.1, 0.55, 0.8, 0.2], [0.02, 0, 0.64, 0.2], [0.1, -0.55, 0.8, 0.2]],
  [[-0.4, 0, 0.2, 1.3], [0.4, 0, 0.2, 1.3]],
];
function sign(col: number, lit: boolean) {
  const g = new Geo().mat(MAT.METAL, 0x4a4c4c); for (const x of [-2.6, 0, 2.6]) g.box(x, 0.3, 0, 0.14, 0.9, 0.14);
  g.mat(MAT.FLAT, 0x17191a).box(0, 1.65, 0, 6.4, 2, 0.24);
  g.mat(lit ? MAT.LIGHT : MAT.FLAT, col);
  for (const face of [0, Math.PI]) {
    g.push(0, 1.65, 0, 0, face);
    LETTERS.forEach((L, i) => { const x = (i - 1.5) * 1.42; for (const [a, b, c, d] of L) g.box(x + a, b, 0.15, c, d, 0.08); if (i === 3) g.box(x, 0, 0.15, 0.2, 1.42, 0.08, { rz: 0.5 }); });
    if (lit) { g.box(0, 0.9, 0.14, 6.1, 0.07, 0.06); g.box(0, -0.9, 0.14, 6.1, 0.07, 0.06); }
    g.pop();
  }
  return g;
}

export const ext: Ext<St> = {
  id: 'servofuel', name: 'Servo stop', blurb: 'Vehicles parked at an open servo slowly repair and rearm.',
  state: w => {
    const servos: Servo[] = [];
    for (const b of w.buildings) if (b.kind === 'servo') {
      let p = -1, best = NEAR; for (const q of w.points) for (const c of q.circles) { const d = dist(b.x, b.z, c.x, c.z) - c.r; if (d < best) { best = d; p = q.id; } }
      if (p >= 0) servos.push({ b: b.id, p: w.points.findIndex(q => q.id === p), shut: false });
    }
    return { servos, until: new Map(), visits: [0, 0], healed: [0, 0], rearmed: 0, lost: 0 };
  },
  sim: {
    second(w, s) {
      for (const q of s.servos) {
        if (q.shut) continue; if (!intact(w.buildings[q.b])) { if (holder(w, q) >= 0) s.lost++; q.shut = true; continue; }
        const T = holder(w, q); if (T < 0) continue;
        for (const u of w.list) {
          if (u.team !== T || u.state !== 'active' || !w.isLight(u) || Math.abs(u.speed) > 0.6 || u.emp > 0 || w.time - u.hitT < QUIET || at(w, q, u) > REACH || served(w, u, s)) continue;
          const heal = Math.min(PATCH, u.def.hp * CAP - u.hp), cd = busy(u); if (heal <= 0 && !cd) continue;
          if (heal > 0) { u.hp += heal; s.healed[T] += heal; }
          if (cd) { s.rearmed++; for (let i = 0; i < u.abCd.length; i++) if (u.abCd[i] > 0) u.abCd[i] = Math.max(0, u.abCd[i] - REARM); if (u.artyCd > 0 && !w.resupplied(u)) u.artyCd = Math.max(0, u.artyCd - REARM); }
          if (w.time - (s.until.get(u.id) ?? -99) > 20) s.visits[T]++;
          s.until.set(u.id, w.time + 0.99);   // just short of a second, so two servos never serve one vehicle twice and the next round always can
        }
      }
    },
  },
  view: {
    init(v, w, s) {
      if (!s.servos.length) return; const n = s.servos.length;
      v.mem.b = [v.batch(sign(0x5dffa0, true), n), v.batch(sign(0xff7a3a, true), n), v.batch(sign(0x5c605e, false), n)]; for (const b of v.mem.b) { b.commit(0); v.root.add(b.mesh); }
    },
    frame(v, w, s, dt) {
      const B = v.mem.b; if (!B) return; const n = [0, 0, 0], us = v.team < 0 ? 0 : v.team, soon = v.every('look', 0.25, dt); v.mem.ring ??= [];
      s.servos.forEach((q, i) => {
        const b = w.buildings[q.b]; if (b.dead) return; const T = holder(w, q), k = T < 0 ? 2 : T === us ? 0 : 1, a = (b.rot * Math.PI) / 2, y = floor(w, b) + 5.55;
        B[k].set(n[k]++, b.x + Math.sin(a) * 6.3, y, b.z + Math.cos(a) * 6.3, a);
        // the reach is only drawn while one of ours is close enough to care, or a vehicle we can see is being looked after
        if (soon) v.mem.ring[i] = T >= 0 && w.list.some(u => u.team === T && w.isLight(u) && u.state === 'active' && at(w, q, u) < REACH + 12 && (T === us || served(w, u, s)) && v.see(u));
        if (T >= 0 && v.mem.ring[i]) v.ring(b.x, b.z, REACH, 0.35, k ? [1, 0.45, 0.2, 0.45] : [0.4, 1, 0.65, 0.45], 4);
      });
      B.forEach((q: any, k: number) => q.commit(n[k]));
    },
  },
  hud: {
    tag: tag('servofuel', GOOD, (w, u, s) => (served(w, u, s) ? 'At the servo' : '')),
    tip(w, u, s) {
      if (!w.isLight(u) || u.state !== 'active') return ''; const q = s.servos.find(x => holder(w, x) === u.team && at(w, x, u) < REACH + 12); if (!q) return '';
      if (served(w, u, s)) return u.hp < u.def.hp * CAP ? 'At the servo: slow repairs, quicker rearming' : 'At the servo: rearming quicker';
      if (w.time - u.hitT < QUIET) return 'The servo will not serve you under fire';
      return u.hp < u.def.hp * CAP || busy(u) ? 'Stop inside the ring to repair and rearm at the servo' : '';
    },
  },
  debrief: (w, team, _me, s) => (s.visits[team] > 0 ? [{ title: 'The servo', lines: [`${s.visits[team] === 1 ? 'One vehicle stop' : `${s.visits[team]} vehicle stops`} at the pumps on our side, ${s.visits[1 - team]} on theirs.${s.lost ? ' The place did not see out the battle.' : ''}`], place: 'side' }] : []),
  probe: (_w, s) => ({ servos: s.servos.length, visits0: s.visits[0], visits1: s.visits[1], healed0: Math.round(s.healed[0]), healed1: Math.round(s.healed[1]), rearmSeconds: s.rearmed, shut: s.servos.filter(q => q.shut).length }),
};
