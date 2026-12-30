import type { Team } from './core'; import { DISCOUNT, UNITS, type PactFx, type UnitDef, type Weapon } from './units'; import { NUMBERS } from './pace';
/** The two sides. Most of it is looks: Pact ground vehicles fire railguns, its aircraft beams and plasma, its hounds lasers. Its squads carry railguns and are two soldiers in powered armour, with the figures of the unit they stand against. The dear vehicles really differ, by about 30% each way. */
export const EDGE = 1.3;
interface Twist { speed?: number; range?: number; dmg?: number; hp?: number; cost?: number; sight?: number; quick?: number; squad?: number; /** fires heavy weapons whatever the other side carries */ heavy?: string; name?: string; desc: string; }
export const PACT: Record<string, Twist> = {
  abrams: { speed: EDGE, range: EDGE, hp: 0.92, cost: 0.95, name: 'Volk Hover Tank', desc: 'Rides on air. Its railgun charges up, then outranges an Abrams. The armour is thin. Pushes through small buildings.' },
  m1a1: { speed: EDGE, range: EDGE, hp: 0.7, cost: 0.875, name: 'Volk-M Hover Tank', desc: 'The older hover tank. Quick, far-reaching and thinly armoured.' },
  redback: { speed: EDGE, dmg: 1.15, hp: 0.7, cost: 0.875, desc: 'Fast carrier with a rail repeater. Cannot take many hits.' },
  at: { range: 1.12, hp: 1.3, dmg: 1.12, desc: 'Two armoured hunters with a rail lance. It arrives at once and reaches further than a Javelin, but only in a straight line: it cannot climb over a hill.' },
  recon: { squad: 1, dmg: 1.1, desc: 'A lone marksman with a long railgun. The slug arrives before the sound. Hard to spot, easy to kill.' },
  boxer: { sight: EDGE, range: 1.15, hp: 0.96, cost: 0.99, desc: 'Its rail repeater outranges a Boxer. Sees further too. Folds quickly.' },
  apache: { speed: EDGE, range: 1.15, hp: 0.95, cost: 0.99, desc: 'A jump jet with one heavy laser that stays on its target and burns through, armour included. It needs a clear line. That laser is all it has against aircraft. The pods hold a single rocket salvo: press its button, then click a unit. Faster than an Apache, a little easier to bring down.' },
  tiger: { speed: 1.2, range: 1.1, hp: 0.8, cost: 1, desc: 'A lean jump jet that clears the sky better than anything else that flies, then turns its plasma on soft targets.' },
  littlebird: { speed: 0.8, hp: 1.4, dmg: 1.15, cost: 1.3, heavy: 'Twin plasma guns', desc: 'No pilot. It drifts in on two big fans, finds you with a red eye and burns you out.' },
  huntsman: { speed: 1.15, quick: 0.85, hp: 0.88, cost: 1, name: 'Molot Howitzer', desc: 'A rail howitzer. Faster, and aims and reloads sooner than a Huntsman, with a little less in each round and thinner sides. Firing gives it away. Keep it back.' },
  militia: { squad: 2, desc: 'Conscripts with one-shot railguns. Dirt cheap, two for one place. One hard volley, then a long recharge.' },
  crew: { squad: 2, desc: 'Out of a burning vehicle with pistols and nothing else.' },
  ute: { cost: 0.7, desc: 'A small scout robot with a needle railgun. Cheap, quick, made of tin. You get one, not two.' },
  gundingo: { squad: 1, hp: 1.4, dmg: 1.58, range: 1.05, cost: 1, desc: 'One hound the size of a horse with a heavy laser on its back. Hunts squads and trucks. Keep it away from tanks.' },
};
for (const [id, t] of Object.entries(PACT)) if (t.cost) DISCOUNT[1][id] = t.cost;
/** Australia pays less too, so the extra places get filled. The gun utes already come two for one. */
for (const d of Object.values(UNITS)) if (d.only !== 1 && !d.fort && !d.bomb && !d.crew && d.id !== 'ute') DISCOUNT[0][d.id] = d.cls === 'inf' ? NUMBERS.men : NUMBERS.price;
/** Pact words for machines whose figures are the same. */
const SAY: Record<string, string> = { bushmaster: 'Carries a squad under a gatling laser, patches up infantry nearby, and drives through fences.', ute: 'A small scout robot with a needle railgun. Cheap, quick, made of tin.', crew: 'Out of a burning vehicle with sidearms and nothing else.' };
/** What Pact hounds and dug-in positions fire instead. Railguns and lasers arrive at once; everything else about the weapon stays. */
const LOOK: Record<Weapon['kind'], ['rail' | 'laser', string, number]> = { bullet: ['laser', 'Pulse laser', 0], auto: ['laser', 'Heavy laser', 0], shell: ['rail', 'Railgun', 2400], missile: ['rail', 'Rail lance', 2400], sam: ['laser', 'Air defence laser', 2400] };
type Look = ['rail' | 'laser', string, number, PactFx];
/** Squads carry railguns too: one sharp crack a slug. */
const SQUAD: Record<Weapon['kind'], Look> = { bullet: ['rail', 'Handheld railgun', 0, 'whip'], auto: ['rail', 'Heavy handheld railgun', 0, 'whip'], shell: ['rail', 'Rail lance', 2400, 'lance'], missile: ['rail', 'Rail lance', 2400, 'lance'], sam: ['rail', 'Sky railgun', 2400, 'sky'] };
/** Ground vehicles are railguns from the big gun down. */
const GROUND: Record<Weapon['kind'], Look> = { bullet: ['rail', 'Needle railgun', 0, 'needle'], auto: ['rail', 'Rail repeater', 0, 'repeater'], shell: ['rail', 'Charged railgun', 2400, 'tank'], missile: ['rail', 'Rail lance', 2400, 'lance'], sam: ['rail', 'Sky railgun', 2400, 'sky'] };
/** The few that carry a laser carry a spinning one, on the turret. */
const GATLING = new Set(['abrams', 'walker', 'm1a1', 'bushmaster', 'uteaa']), SPIN: Look = ['laser', 'Gatling laser', 0, 'gatling'];
/** Aircraft hold one beam on the target, or throw burning gas that has to get there. */
const AIR: Record<Weapon['kind'], Look> = { bullet: ['laser', 'Cutting beam', 0, 'beam'], auto: ['laser', 'Cutting beam', 0, 'beam'], shell: ['laser', 'Plasma caster', 150, 'plasma'], missile: ['laser', 'Plasma caster', 150, 'plasma'], sam: ['laser', 'Sky beam', 2400, 'beam'] }, GAS: Look = ['laser', 'Plasma gun', 0, 'plasma'], GASSY = new Set(['tiger', 'littlebird']);
/** The jump jet's one gun: the anti-tank missile and the chain gun of an Apache poured into a single beam. It does their damage a little at a time, and reaches squads less well from far off. The rockets are its special. */
export const BURN = { tick: 0.6, near: 0.8, /** the one thing an attack jump jet has against aircraft */ air: 0.45 };
function heavyLaser([m, g]: Weapon[]): Weapon { const a = (m.dmg * m.acc) / m.reload, b = ((g.dmg * g.acc) / g.reload) * BURN.near, vs = { ...m.vs }; for (const k of Object.keys(vs) as (keyof typeof vs)[]) vs[k] = k === 'air' ? BURN.air : m.vs[k] + (g.vs[k] * b) / a; return { ...m, kind: 'auto', name: 'Heavy laser', look: 'laser', fx: 'beam', speed: 0, acc: 0.95, reload: BURN.tick, dmg: (a * BURN.tick) / 0.95, vs, splash: undefined }; }
/** Seconds a tank's railgun takes to charge. It charges while it reloads, so only the first shot of a fight waits. */
export const CHARGE = 1.1;
export function energy(w: Weapon, d: UnitDef, kit = false): Weapon {
  const gun = w.kind === 'bullet' || w.kind === 'auto', air = d.cls === 'air';
  if (d.cls === 'inf' && !d.beast) { const [look, name, speed, fx] = SQUAD[w.kind]; return { ...w, look, name: d.crew ? 'Rail pistols' : name, speed, fx }; }
  if (!air && d.cls !== 'light' && d.cls !== 'heavy') { const [look, name, speed] = LOOK[w.kind]; return { ...w, look, name, speed }; }
  const [look, name, speed, fx] = air ? (gun && GASSY.has(d.id) ? GAS : AIR[w.kind]) : gun && (kit ? w.kind === 'bullet' : GATLING.has(d.id)) ? SPIN : GROUND[w.kind];
  return { ...w, look, name, speed, fx, ...(fx === 'tank' ? { charge: CHARGE } : {}) };
}
function pact(d: UnitDef): UnitDef {
  const t = PACT[d.id], q: UnitDef = { ...d, pact: true, weapons: d.weapons.map(w => (t?.heavy ? { ...energy({ ...w, kind: 'auto' }, d), name: t.heavy } : energy(w, d))) }; if (d.id === 'apache') q.weapons = [heavyLaser(d.weapons)]; if (d.cls === 'inf') q.squad = t?.squad ?? 2; if (d.id === PAIR) { q.carry = undefined; q.abilities = d.abilities.filter(a => a !== 'dismount'); } if (SAY[d.id]) q.desc = SAY[d.id]; if (!t) return q;
  q.hp = Math.round(d.hp * (t.hp ?? 1)); q.cost = Math.round(d.cost * (t.cost ?? 1)); q.speed = Math.round(d.speed * (t.speed ?? 1) * 10) / 10; q.sight = Math.round(d.sight * (t.sight ?? 1)); q.desc = t.desc; if (t.name) q.enemyName = t.name; q.quick = t.quick;
  q.weapons = q.weapons.map((w, i) => (i ? w : { ...w, range: Math.round(w.range * (t.range ?? 1)), dmg: w.dmg * (t.dmg ?? 1) })); return q;
}
/** The one that walks. */ export const WALKER = 'walker';
/** Two gun utes come for the price, and the place, of one. */
export const PAIR = 'ute'; export const batch = (id: string, team: Team) => (id === PAIR && team === 0 ? 2 : 1);
const done = new WeakMap<UnitDef, [UnitDef, UnitDef]>();
/** A unit as one side fields it. */
const aus = (d: UnitDef): UnitDef => { const tin = !d.fort && !d.bomb && (d.cls === 'light' || d.cls === 'heavy' || d.cls === 'air'); return batch(d.id, 0) > 1 || tin || DISCOUNT[0][d.id] ? { ...d, cost: Math.round(d.cost * (DISCOUNT[0][d.id] ?? 1)) / batch(d.id, 0), hp: tin ? Math.round(d.hp * NUMBERS.hull) : d.hp } : d; };
export function teamDef(id: string, team: Team): UnitDef { const d = UNITS[id]; let q = done.get(d); if (!q) done.set(d, (q = [aus(d), pact(d)])); return q[team]; }
/** Places a unit takes up in a commander's force. */
/** Pact vehicles that ride on air: every one but the cheapest, and the one with legs. */
export const hovers = (d: UnitDef) => !!d.pact && (d.cls === 'light' || d.cls === 'heavy') && d.id !== PAIR && d.id !== WALKER;
export const place = (d: UnitDef) => (d.crew ? 0 : d.half || (d.id === PAIR && !d.pact) ? 0.5 : 1);
