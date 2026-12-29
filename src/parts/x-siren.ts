// The town fire siren. One old motor siren on a pole beside the hall (or whatever the town has instead). When fire gets in
// among the houses the red lamp on top flashes for a while, and then leaves everyone alone for a good long while.
// The siren itself makes no sound: the player asked for everything that goes "wee woo" to go, and this was one. Do not put it back.
// It is scenery only: it changes nothing about the fight, and both sides see the same thing.
import { Geo, MAT, type Model } from '../render/kit';
import type { Ext } from '../sim/ext';
import { SIZE, CELL, N, cellAt, cellOf, dist } from '../sim/core';
import { KINDS, S, type BuildingKind } from '../sim/maps';
import { extent } from '../sim/nav';
import type { World } from '../sim/world';

/** Where a town would put it, best first. */
const SITES: BuildingKind[] = ['hall', 'station', 'school', 'church', 'pavilion', 'pub'];
const HOMES: BuildingKind[] = ['house', 'house2', 'flats', 'shop', 'pub'];
const REACH = 300, SERIOUS = 14, GAP = 330, CALM = 45, MOST = 3, RUN = 20;

interface St {
  /** building the siren belongs to, -1 for none */ b: number; x: number; z: number; /** direction away from the wall */ out: number;
  homes: { b: number; ring: number[] }[];
  /** homes alight or with fire at the fence, right now and at worst */ now: number; worst: number;
  /** builds a point a second for every home alight, drains when none is: one house well alight, or several just caught */ heat: number; calm: number; armed: boolean; runs: number; at: number;
}

/** Once its building is wrecked the siren has no power, and stays quiet for good. */
const works = (w: World, s: St) => { const b = w.buildings[s.b]; return !!b && !b.dead && b.hp > b.max * 0.2; };
const sounding = (w: World, s: St) => s.runs > 0 && w.time - s.at < RUN && works(w, s);

function setUp(w: World): St {
  const s: St = { b: -1, x: 0, z: 0, out: 0, homes: [], now: 0, worst: 0, heat: 0, calm: 0, armed: true, runs: 0, at: -9999 };
  let rank = 99, far = 1e9;
  for (const b of w.buildings) { const k = SITES.indexOf(b.kind), d = dist(b.x, b.z, SIZE / 2, SIZE / 2); if (k >= 0 && (k < rank || (k === rank && d < far - 0.01))) { rank = k; far = d; s.b = b.id; } }
  const home = w.buildings[s.b]; if (!home) return s;
  // a clear spot against the wall, off the road
  const [ex, ez] = extent(home), a = ex / 2 + 1.7, c = ez / 2 + 1.7, near: [number, number][] = [[a, c * 0.6], [-a, -c * 0.6], [a, -c * 0.6], [-a, c * 0.6], [a * 0.6, c], [-a * 0.6, -c], [a * 0.6, -c], [-a * 0.6, c]];
  const clear = near.find(([x, z]) => { const i = cellAt(home.x + x, home.z + z), g = w.map.surf[i]; return w.nav.bld[i] < 0 && g !== S.ASPHALT && g !== S.WATER && g !== S.BALLAST && w.treeD[i] === 0; }) ?? near[0];
  s.x = home.x + clear[0]; s.z = home.z + clear[1]; s.out = Math.abs(clear[0]) >= a ? Math.sign(clear[0]) * Math.PI / 2 : clear[1] > 0 ? 0 : Math.PI;
  for (const b of w.buildings) {
    if (!HOMES.includes(b.kind) || dist(b.x, b.z, s.x, s.z) > REACH) continue;
    const [bw, bd] = extent(b), ring: number[] = [];
    for (let z = cellOf(b.z - bd / 2 - CELL); z <= cellOf(b.z + bd / 2 + CELL); z++) for (let x = cellOf(b.x - bw / 2 - CELL); x <= cellOf(b.x + bw / 2 + CELL); x++) if (x >= 0 && z >= 0 && x < N && z < N && w.nav.bld[z * N + x] < 0) ring.push(z * N + x);
    s.homes.push({ b: b.id, ring });
  }
  return s;
}

// ------------------------------------------------------------------------------------------------ the pole
const HEAD = 9.6;
const pole = () => {
  const g = new Geo().mat(MAT.TIMBER, 0x7a6a56).cyl(0, 4.4, 0, 0.17, 0.12, 9.4, 'y', 8);
  g.mat(MAT.PMETAL, 0x6f7672).box(0, 1.5, 0.22, 0.42, 0.6, 0.2).mat(MAT.METAL, 0x4c4f4c).cyl(0.1, 5.2, 0.15, 0.025, 0.025, 6.9, 'y', 5);
  for (let i = 0; i < 11; i++) g.box(i % 2 ? 0.2 : -0.2, 2.9 + i * 0.5, 0, 0.26, 0.03, 0.03);
  // the siren: motor in the middle, a flared mouth at each end, a tin hat over the lot
  g.mat(MAT.METAL, 0x55584f).box(0, HEAD - 0.42, 0, 0.7, 0.08, 0.5).mat(MAT.PMETAL, 0xa8322a).cyl(0, HEAD, 0, 0.27, 0.27, 0.6, 'z', 12);
  g.cyl(0, HEAD, 0.55, 0.3, 0.52, 0.5, 'z', 14).cyl(0, HEAD, -0.55, 0.52, 0.3, 0.5, 'z', 14).mat(MAT.FLAT, 0x1a1a18).cyl(0, HEAD, 0.805, 0.44, 0.44, 0.02, 'z', 14).cyl(0, HEAD, -0.805, 0.44, 0.44, 0.02, 'z', 14);
  return g.mat(MAT.CORRUGATED, 0x9aa09c).cyl(0, HEAD + 0.68, 0, 0.85, 0.08, 0.24, 'y', 10).mat(MAT.METAL, 0x4c4f4c).box(0.36, HEAD + 0.12, 0, 0.04, 1, 0.04).box(-0.36, HEAD + 0.12, 0, 0.04, 1, 0.04);
};
const lamp = () => new Geo().mat(MAT.LIGHT, 0xff3a20).cyl(0, HEAD + 0.95, 0, 0.16, 0.12, 0.32, 'y', 8);
export const budget = 1200;
export const models: Record<string, (r: () => number) => Model> = { x_siren_pole: () => ({ parts: [{ name: 'hull', geo: pole() }] }) };

export const ext: Ext<St> = {
  id: 'siren', name: 'Town fire lamp', blurb: 'A red lamp flashes over the town when fire gets in among the houses.',
  state: setUp,
  sim: {
    second(w, s) {
      if (s.b < 0 || s.runs >= MOST || !works(w, s)) return;
      let n = 0;
      for (const h of s.homes) {
        const b = w.buildings[h.b]; if (b.burn > 0) { n++; continue; }
        if (b.dead || !w.burning.length) continue;
        let f = 0; for (const c of h.ring) if (w.fire[c] > 0 && ++f > 1) { n++; break; }
      }
      s.now = n; s.worst = Math.max(s.worst, n); s.heat = n ? Math.min(SERIOUS, s.heat + n) : Math.max(0, s.heat - 0.5); s.calm = n === 0 ? s.calm + 1 : 0;
      if (!s.armed && s.calm >= CALM && w.time - s.at > GAP) s.armed = true;
      if (s.armed && s.heat >= SERIOUS) { s.armed = false; s.runs++; s.at = w.time; w.moment(`Fire takes hold among the houses and the fire lamp flashes at the ${KINDS[w.buildings[s.b].kind].name.toLowerCase()}`); }
    },
  },
  view: {
    init(v, w, s) {
      if (s.b < 0) return;
      const g = new v.THREE.Group(), p = v.mesh(pole(), 2, 0.4), l = v.mesh(lamp(), 2, 0.4); g.add(p, l); g.position.set(s.x, v.ground(s.x, s.z) - 0.1, s.z); g.rotation.set(0, s.out, 0, 'YXZ'); l.visible = false; v.root.add(g); Object.assign(v.mem, { g, p, l, lean: works(w, s) ? 0 : 1 });
    },
    frame(v, w, s, dt) {
      const m = v.mem; if (!m.g) return;
      const on = sounding(w, s), flash = on && (v.time * 1.4) % 1 < 0.45;
      if (flash && !m.l.visible) v.light(s.x, v.ground(s.x, s.z) + HEAD + 1, s.z, 16, [3, 0.5, 0.25], 0.3);
      m.l.visible = flash;
      // the pole goes with the building: leaning, scorched and dark
      if (m.lean < 1 && w.buildings[s.b].dead) m.lean = Math.min(1, m.lean + dt * 0.7);
      if (w.buildings[s.b].dead) { m.g.rotation.x = 0.5 * m.lean * m.lean; m.p.userData.ob.z = 0.8 * m.lean; }
    },
  },
  probe: (w, s) => ({ siteKind: s.b < 0 ? -1 : SITES.indexOf(w.buildings[s.b].kind), homesInReach: s.homes.length, worstHomesAlight: s.worst, sirenRuns: s.runs, lastAt: Math.round(s.at), siteStanding: works(w, s) ? 1 : 0 }),
};
