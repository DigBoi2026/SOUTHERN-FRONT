import type { Role } from './core';

export type ArmourClass = 'inf' | 'light' | 'heavy' | 'air' | 'struct';
export type WeaponKind = 'bullet' | 'auto' | 'shell' | 'missile' | 'sam';

/** tank: charged railgun. repeater, needle: smaller railguns. lance, sky: single long shots at vehicles and at aircraft. gatling: spinning laser. beam: one laser held on the target. plasma: bolts of burning gas. whip: a squad's handheld railguns. ripple: one volley, drawn as four small guided missiles. */
export type PactFx = 'tank' | 'repeater' | 'needle' | 'lance' | 'sky' | 'gatling' | 'beam' | 'plasma' | 'whip' | 'ripple';

export interface Weapon {
  name: string; kind: WeaponKind; dmg: number; reload: number; range: number; minRange?: number;
  speed: number;                       // 0 = instant
  acc: number;                         // hit chance vs a stationary target at half range
  splash?: number;                     // metres
  burst?: number;                      // rounds drawn for one pull of the trigger
  radar?: boolean;                     // only for things that carry anti-air missiles
  vs: Record<ArmourClass, number>;
  mount: 'turret' | 'hull' | 'free';
  look?: 'rail' | 'laser';               // drawn as a beam instead of a round
  fx?: PactFx;                         // which Pact vehicle weapon it is: each has its own beam and sound
  charge?: number;                     // seconds it builds up before a shot; overlaps the reload, so only the first shot waits
  salvo?: number;                      // missiles before the long reload
}

export type AbilityId = 'sprint' | 'tandem' | 'mines' | 'lase' | 'dismount' | 'detect' | 'smoke' | 'heavyround' | 'overwatch' | 'overdrive' | 'flares' | 'rocketrun' | 'entrench' | 'release' | 'dome' | 'airburst' | 'gustav' | 'crewshot' | 'skyshot' | 'thermo' | 'antimat' | 'lowshot';
export interface AbilityDef { id: AbilityId; name: string; cd: number; dur: number; desc: string; }
export const ABILITIES: Record<AbilityId, AbilityDef> = {
  sprint:     { id: 'sprint', name: 'Sprint', cd: 35, dur: 8, desc: 'Move at double pace for 8 seconds.' },
  tandem:     { id: 'tandem', name: 'Tandem warhead', cd: 40, dur: 20, desc: 'Click an enemy: one missile at double damage, straight away.' },
  mines:      { id: 'mines', name: 'Lay mines', cd: 45, dur: 0, desc: 'Click a spot: they walk there and lay an anti-vehicle minefield.' },
  lase:       { id: 'lase', name: 'Laser designate', cd: 40, dur: 14, desc: 'Click an enemy: it takes 60% more damage from everyone for 14 seconds.' },
  dismount:   { id: 'dismount', name: 'Rapid dismount', cd: 20, dur: 6, desc: 'Unload instantly; the squad comes out sprinting.' },
  detect:     { id: 'detect', name: 'Raise mast', cd: 45, dur: 15, desc: 'Sight range up 70% and concealed enemies revealed.' },
  smoke:      { id: 'smoke', name: 'Smoke dischargers', cd: 40, dur: 0, desc: 'Click a spot up to 45 m away. Breaks line of sight and missile locks.' },
  heavyround: { id: 'heavyround', name: 'Long-rod round', cd: 35, dur: 20, desc: 'Click an enemy: one main gun round at 2.2x damage, straight away. Rarely misses a target that is standing still.' },
  overwatch:  { id: 'overwatch', name: 'Radar overwatch', cd: 50, dur: 15, desc: 'Range up 30% and reload halved for 15 seconds.' },
  overdrive:  { id: 'overdrive', name: 'Field overhaul', cd: 50, dur: 12, desc: 'Triple repair rate for 12 seconds.' },
  flares:     { id: 'flares', name: 'Flares', cd: 30, dur: 6, desc: 'Incoming missiles miss for 6 seconds.' },
  rocketrun:  { id: 'rocketrun', name: 'Missile salvo', cd: 55, dur: 0, desc: 'Click an enemy on the ground. Eight heavy missiles leave in under three seconds: they share themselves out over everything you can see near it, or all go for the one. Then full power for the way out.' },
  airburst:   { id: 'airburst', name: 'Airburst shell', cd: 45, dur: 0, desc: 'Click an aircraft: a proximity-fused shell bursts beside it. The only way the main gun can touch one.' },
  gustav:     { id: 'gustav', name: 'Anti-tank rocket', cd: 45, dur: 0, desc: 'Click a tank or vehicle: a shoulder-fired rocket that bites through armour nothing else they carry can scratch.' },
  crewshot:   { id: 'crewshot', name: 'Anti-tank rocket', cd: 45, dur: 0, desc: 'Click a tank or vehicle: the crew lean out and fire a shoulder rocket at it.' },
  skyshot:    { id: 'skyshot', name: 'Anti-air missile', cd: 45, dur: 0, desc: 'Click an aircraft: one homing missile, straight away.' },
  thermo:     { id: 'thermo', name: 'Thermobaric rocket', cd: 45, dur: 0, desc: 'Click infantry: a pressure blast that clears squads out of buildings, trenches and sandbags.' },
  antimat:    { id: 'antimat', name: 'Armour-piercing round', cd: 40, dur: 0, desc: 'Click a vehicle: one heavy round straight through the engine bay.' },
  lowshot:    { id: 'lowshot', name: 'Low-angle shot', cd: 50, dur: 0, desc: 'Click a vehicle: an anti-air missile fired flat along the ground.' },
  release:    { id: 'release', name: 'Release swarm', cd: 9999, dur: 7, desc: 'Once only, one press. The truck stops and empties its container: 96 drones go for the best target anybody can see within 230 m, then hunt around it for about 20 seconds. The empty truck drives home and frees its place at once.' },
  dome:       { id: 'dome', name: 'Raise dome', cd: 34, dur: 20, desc: 'Parks and raises a shield 60 metres across for 20 seconds. Friends inside take 70% less from anyone outside. Enough fire bursts it early. Walk in under it and it does nothing.' },
  entrench:   { id: 'entrench', name: 'Dig in', cd: 12, dur: 0, desc: 'Dig a trench here in two and a half seconds. Chocos in it take half damage. It stays when they leave: right-click it to put any squad in, which takes a third less.' },
};
/** Abilities that wait for the next click, and what that click has to be on. The rest work at once. */
export const ABILITY_AIM: Partial<Record<AbilityId, 'enemy' | 'ground'>> = { tandem: 'enemy', heavyround: 'enemy', lase: 'enemy', rocketrun: 'enemy', smoke: 'ground', mines: 'ground', airburst: 'enemy', gustav: 'enemy', crewshot: 'enemy', skyshot: 'enemy', thermo: 'enemy', antimat: 'enemy', lowshot: 'enemy' };
/** How far each can be thrown or pointed. */
export const ABILITY_REACH: Partial<Record<AbilityId, number>> = { lase: 230, rocketrun: 170, smoke: 45, mines: 8, airburst: 150, gustav: 100, crewshot: 100, skyshot: 160, thermo: 130, antimat: 170, lowshot: 180 };
/** The kind of weapon that fires the special round. */
export const SPECIAL: Partial<Record<AbilityId, WeaponKind>> = { tandem: 'missile', heavyround: 'shell' };
/** The heaviest vehicle of each branch: 2 drives through small buildings, fences and trees, 1 through fences and trees. Everyone else finds a way round. */
export const CRUSH: Record<string, 1 | 2> = { abrams: 2, walker: 2, hercules: 2, bushmaster: 1 };
/** One key for each ability, for good: R moves or looks, C protects. Missiles and special shots have none: press the button, then click the unit. F belongs to the artillery. */
export const ABILITY_KEY: Record<AbilityId, '' | 'R' | 'C'> = { tandem: '', heavyround: '', rocketrun: '', lase: '', release: 'R', sprint: 'R', /* U does it, with everything else that gets out */ dismount: '', detect: 'R', overwatch: 'R', overdrive: 'R', smoke: 'C', flares: 'C', mines: 'C', entrench: 'C', dome: '', airburst: '', gustav: '', crewshot: '', skyshot: '', thermo: '', antimat: '', lowshot: '' };
/** One shot each at a kind of target the unit's own weapons cannot hurt: what it may be fired at, and the round itself. Homing, and too heavy to glance off anything. */
const one = (name: string, dmg: number, speed: number, acc: number, vs: Partial<Record<ArmourClass, number>>, splash?: number): Weapon => ({ name, kind: 'missile', dmg: dmg / 2 /* it is fired as a special round, at double */, reload: 1, range: 100, speed, acc, vs: { inf: 0, light: 0, heavy: 0, air: 0, struct: 0.5, ...vs }, mount: 'free', ...(splash ? { splash } : {}) });
export const EXTRA: Partial<Record<AbilityId, { on: ArmourClass[]; w: Weapon }>> = {
  airburst: { on: ['air'], w: one('Airburst shell', 620, 210, 0.85, { air: 1 }) }, gustav: { on: ['heavy', 'light'], w: one('Anti-tank rocket', 620, 95, 0.9, { heavy: 1, light: 0.8 }) }, crewshot: { on: ['heavy', 'light'], w: one('Anti-tank rocket', 620, 95, 0.9, { heavy: 1, light: 0.8 }) },
  skyshot: { on: ['air'], w: one('Anti-air missile', 480, 130, 0.85, { air: 1 }) }, thermo: { on: ['inf'], w: one('Thermobaric rocket', 420, 90, 0.95, { inf: 1, struct: 1 }, 7) }, antimat: { on: ['heavy', 'light'], w: one('Armour-piercing round', 460, 320, 0.95, { heavy: 1, light: 1 }) }, lowshot: { on: ['heavy', 'light'], w: one('Low-angle missile', 760, 130, 0.9, { heavy: 1, light: 1 }) },
};
/** Who carries which. */
const CARRIES: Record<string, AbilityId> = { abrams: 'airburst', boxer: 'airburst', ute: 'gustav', bushmaster: 'gustav', at: 'thermo', manpad: 'gustav', recon: 'antimat', militia: 'gustav', dingo: 'skyshot', gundingo: 'gustav', /* round 26: the attack helicopters have no answer to aircraft, their rocket salvo is their special */ tiger: 'thermo', littlebird: 'antimat', nasams: 'lowshot', huntsman: 'skyshot', hercules: 'gustav', swarm: 'crewshot', aegis: 'crewshot', walker: 'skyshot' };

export interface UnitDef {
  id: string; name: string; enemyName: string; short: string;
  cls: ArmourClass; cost: number; hp: number; speed: number; turn: number; radius: number; sight: number;
  armour: [number, number, number];    // damage multipliers: front, side, rear. Every vehicle and aircraft has a strong nose and a weak back
  weapons: Weapon[]; abilities: AbilityId[];
  roles: Role[];                       // full access
  squad?: number; /** a vehicle's crew on foot: takes no place in the force, holds nothing, slips away after a while */ crew?: boolean; carry?: number; repair?: number; resupply?: boolean; arty?: boolean; fort?: boolean; reveal?: number; pact?: boolean; /** only this side can buy it */ only?: 0 | 1; /** kept for the story missions, not for sale */ shelved?: boolean; /** takes half a place in a commander's force */ half?: boolean; /** runs on four legs: no buildings, no carriers */ beast?: boolean; /** goes off when it reaches the enemy: damage for each one still running, and how far it carries */ bomb?: { dmg: number; r: number }; /** artillery: share of the usual time to lay and reload, and of the usual weight of shell */ quick?: number;
  drop: 'chute' | 'heavy' | 'fly' | 'none';
  desc: string;
}

const mg = (dmg: number, range = 95, air = 0.35): Weapon => ({ name: 'Machine gun', kind: 'bullet', dmg, reload: 0.5, range, speed: 0, acc: 0.8, vs: { inf: 1, light: 0.22, heavy: 0.03, air, struct: 0.06 }, mount: 'free' });
const auto30 = (dmg: number, range = 115): Weapon => ({ name: '30 mm autocannon', kind: 'auto', dmg, reload: 0.6, range, speed: 0, acc: 0.78, vs: { inf: 0.62, light: 0.9, heavy: 0.17, air: 0.45, struct: 0.3 }, mount: 'turret' });
const gun120 = (dmg: number, reload: number, range = 130): Weapon => ({ name: '120 mm gun', kind: 'shell', dmg, reload, range, speed: 260, acc: 0.88, splash: 4, vs: { inf: 0.26, light: 1.15, heavy: 0.95, air: 0, struct: 0.7 }, mount: 'turret' });

export const UNITS: Record<string, UnitDef> = {
  rifle: { id: 'rifle', name: 'Rifle Squad', enemyName: 'Line Infantry', short: 'RFL', shelved: true, cls: 'inf', cost: 150, hp: 330, speed: 6.2, turn: 9, radius: 2.2, sight: 105, armour: [1, 1, 1],
    weapons: [{ name: 'EF88 rifles', kind: 'bullet', dmg: 10, reload: 0.5, range: 90, speed: 0, acc: 0.85, vs: { inf: 1, light: 0.24, heavy: 0.03, air: 0.2, struct: 0.03 }, mount: 'free' }],
    abilities: ['sprint'], roles: ['infantry'], squad: 8, drop: 'chute', desc: 'Holds buildings. Dies fast in the open.' },
  at: { id: 'at', name: 'Anti-Armour Squad', enemyName: 'Tank Hunters', short: 'AT', cls: 'inf', cost: 250, hp: 255, speed: 5.4, turn: 9, radius: 2, sight: 138, armour: [1, 1, 1],
    weapons: [{ name: 'Javelin', kind: 'missile', dmg: 300, reload: 6.6, range: 158, minRange: 10, speed: 75, acc: 0.95, vs: { inf: 0.12, light: 1, heavy: 1, air: 0.45, struct: 0.35 }, mount: 'free' }, { ...mg(2.4, 75, 0.1), name: 'Carbines' }],
    abilities: ['tandem'], roles: ['infantry'], squad: 5, drop: 'chute', desc: 'Kills tanks from windows and tree lines, from further than a tank can see. Let them settle unseen: the first volley hits nearly twice as hard.' },
  engineer: { id: 'engineer', name: 'Combat Engineers', enemyName: 'Sappers', short: 'ENG', shelved: true, cls: 'inf', cost: 170, hp: 300, speed: 5.8, turn: 9, radius: 2, sight: 95, armour: [1, 1, 1],
    weapons: [{ ...mg(5.2, 70, 0.1), name: 'Carbines' }], abilities: ['mines'], roles: ['support'], squad: 6, repair: 12, drop: 'chute', desc: 'Repairs vehicles and lays minefields.' },
  recon: { id: 'recon', name: 'Sniper Team', enemyName: 'Marksmen', short: 'SNP', cls: 'inf', cost: 220, hp: 215, speed: 6.6, turn: 9, radius: 1.8, sight: 180, armour: [1, 1, 1],
    weapons: [{ name: '.338 sniper rifle', kind: 'bullet', dmg: 205, reload: 5, range: 170, speed: 0, acc: 0.95, vs: { inf: 1, light: 0.14, heavy: 0.02, air: 0.12, struct: 0.02 }, mount: 'free' }],
    abilities: ['lase'], roles: ['infantry'], squad: 2, reveal: 0.55, drop: 'chute', desc: 'One shot, one man, from further than anyone can answer. Hard to spot. Marks targets for everyone else.' },
  manpad: { id: 'manpad', name: 'Anti-Air Team', enemyName: 'Sky Hunters', short: 'AA', cls: 'inf', cost: 200, hp: 270, speed: 5.8, turn: 9, radius: 2, sight: 155, armour: [1, 1, 1],
    weapons: [{ name: 'Stinger', kind: 'sam', dmg: 240, reload: 7.5, range: 195, speed: 125, acc: 0.88, vs: { inf: 0, light: 0, heavy: 0, air: 1, struct: 0 }, mount: 'free' }, { ...mg(3.4, 80, 0.15), name: 'Carbines' }],
    abilities: ['sprint'], roles: ['infantry'], squad: 4, drop: 'chute', desc: 'Shoulder-fired missiles from a window or a tree line. They outreach a gunship, and two teams will bring one down. Best from a roof.' },
  militia: { id: 'militia', name: 'Chocos', enemyName: 'Levy Rifles', short: 'CHO', only: 0, cls: 'inf', cost: 80, hp: 235, speed: 6, turn: 9, radius: 2.2, sight: 132, armour: [1, 1, 1], half: true,
    weapons: [{ name: '.30-30 single-shot rifles', kind: 'bullet', dmg: 66, reload: 2.6, range: 112, speed: 0, acc: 0.86, vs: { inf: 1, light: 0.5, heavy: 0.07, air: 0.12, struct: 0.03 }, mount: 'free' }],
    abilities: ['entrench'], roles: ['infantry'], squad: 6, drop: 'chute', desc: 'Part-timers with .30-30s. Dirt cheap, two for one place. One hard volley, then a long reload.' },
  dingo: { id: 'dingo', name: 'Bomb Dingos', enemyName: 'Burster Hounds', short: 'BMB', cls: 'inf', cost: 100, hp: 330, speed: 17, turn: 9, radius: 1.8, sight: 95, armour: [1, 1, 1], only: 0, half: true, beast: true, bomb: { dmg: 470, r: 10 },
    weapons: [{ name: 'Strapped charges', kind: 'shell', dmg: 0, reload: 0.25, range: 10, speed: 0, acc: 1, vs: { inf: 0.5, light: 1, heavy: 1, air: 0, struct: 0.5 }, mount: 'free' }],
    abilities: ['sprint'], roles: ['infantry'], squad: 3, drop: 'chute', desc: 'Half machine, all bite. They run at the nearest enemy and blow up. Best against guns, launchers and squads.' },
  gundingo: { id: 'gundingo', name: 'Gun Dingos', enemyName: 'Fenrir Hound', short: 'DNG', cls: 'inf', cost: 200, hp: 420, speed: 13.5, turn: 9, radius: 2, sight: 125, armour: [1, 1, 1], only: 1, beast: true,
    weapons: [{ ...mg(9.5, 98, 0.35), name: 'Back-mounted .50 cal', vs: { inf: 1, light: 0.8, heavy: 0.16, air: 0.35, struct: 0.06 } }],
    abilities: ['sprint'], roles: ['infantry'], squad: 2, drop: 'chute', desc: 'Two cyber dingos with heavy machine guns on their backs. Fast flankers.' },
  bushmaster: { id: 'bushmaster', name: 'Bushmaster PMV', enemyName: 'Drover APC', short: 'PMV', half: true, cls: 'light', cost: 200, hp: 520, speed: 17, turn: 1.9, radius: 3.8, sight: 105, armour: [0.85, 1.05, 1.3],
    weapons: [{ ...mg(7.5, 100, 0.4), name: 'Remote .50 cal' }], abilities: ['dismount'], roles: ['armour'], carry: 1, drop: 'chute', desc: 'Carries a squad, patches up infantry nearby, and drives through fences.' },
  hawkei: { id: 'hawkei', name: 'Hawkei PMV-L', enemyName: 'Lynx Scout', short: 'HWK', shelved: true, cls: 'light', cost: 200, hp: 400, speed: 21, turn: 2.4, radius: 3, sight: 150, armour: [0.95, 1.1, 1.3],
    weapons: [{ ...mg(7, 105, 0.4), name: 'Remote .50 cal' }], abilities: ['detect'], roles: ['infantry', 'air'], reveal: 0.6, drop: 'chute', desc: 'Fast eyes. Raise the mast to find hidden units.' },
  ute: { id: 'ute', name: 'HiLux Gun Ute', enemyName: 'Strix Scout Robot', short: 'UTE', cls: 'light', cost: 110, hp: 230, speed: 22, turn: 2.6, radius: 2.9, sight: 115, armour: [1, 1.15, 1.35],
    weapons: [{ ...mg(7.5, 100, 0.45), name: '.50 cal on a post', mount: 'turret' }], abilities: ['dismount'], carry: 1, roles: ['armour'], drop: 'chute', desc: 'Someone\'s farm ute with a heavy machine gun. Cheap, quick, made of tin. A squad fits on the tray.' },
  utegun: { id: 'utegun', name: 'LandCruiser Recoilless', enemyName: 'Strix Hunter Robot', short: 'RCL', shelved: true, cls: 'light', cost: 175, hp: 240, speed: 20, turn: 2.4, radius: 3, sight: 105, armour: [1, 1.15, 1.35],
    weapons: [{ name: '106 mm recoilless rifle', kind: 'shell', dmg: 125, reload: 7, range: 120, speed: 230, acc: 0.78, splash: 3, vs: { inf: 0.3, light: 1.1, heavy: 0.8, air: 0, struct: 0.7 }, mount: 'turret' }], abilities: [], roles: ['armour', 'infantry'], drop: 'chute', desc: 'An old tank killer on an older tray. Hit from the side, then leave.' },
  uteaa: { id: 'uteaa', name: 'Unimog Flak Truck', enemyName: 'Strix Air Guard', short: 'FLK', shelved: true, cls: 'light', cost: 225, hp: 300, speed: 16, turn: 2, radius: 3.4, sight: 125, armour: [1, 1.15, 1.35],
    weapons: [{ name: 'Twin 23 mm', kind: 'auto', dmg: 12, reload: 0.5, range: 135, speed: 0, acc: 0.72, vs: { inf: 0.8, light: 0.6, heavy: 0.06, air: 1, struct: 0.12 }, mount: 'turret' }], abilities: [], roles: ['support', 'armour'], drop: 'chute', desc: 'Twin guns that keep helicopters honest and shred men in the open.' },
  boxer: { id: 'boxer', name: 'Boxer CRV', enemyName: 'Vargr Recce', short: 'BXR', cls: 'light', cost: 500, hp: 740, speed: 16, turn: 1.7, radius: 4.1, sight: 135, armour: [0.7, 1.05, 1.45],
    weapons: [auto30(27, 122), { name: 'Spike missile', kind: 'missile', dmg: 190, reload: 16, range: 135, speed: 80, acc: 0.92, vs: { inf: 0.1, light: 1, heavy: 1, air: 0.4, struct: 0.4 }, mount: 'turret' }],
    abilities: ['detect', 'smoke'], carry: 1, roles: ['armour'], reveal: 0.45, drop: 'heavy', desc: 'Fast flanker. Shreds light vehicles and infantry.' },
  redback: { id: 'redback', name: 'AS21 Redback', enemyName: 'Kolos IFV', short: 'RBK', shelved: true, cls: 'heavy', cost: 650, hp: 860, speed: 13.5, turn: 1.6, radius: 4.2, sight: 110, armour: [0.68, 1.05, 1.55],
    weapons: [auto30(27), { name: 'Spike LR2', kind: 'missile', dmg: 210, reload: 14, range: 135, speed: 80, acc: 0.92, vs: { inf: 0.1, light: 1, heavy: 1, air: 0.4, struct: 0.4 }, mount: 'turret' }],
    abilities: ['smoke', 'dismount'], roles: ['armour', 'infantry'], carry: 1, drop: 'heavy', desc: 'Fights its way in, then drops a squad.' },
  abrams: { id: 'abrams', name: 'M1A2 SEPv3 Abrams', enemyName: 'Volk Main Battle Tank', short: 'MBT', cls: 'heavy', cost: 850, hp: 1700, speed: 12.5, turn: 1.3, radius: 4.6, sight: 100, armour: [0.5, 1.05, 1.85],
    weapons: [gun120(230, 5.2), { ...mg(20, 95, 0.2), reload: 1.4, burst: 14, name: 'Roof .50 cal' }], abilities: ['heavyround', 'smoke'], roles: ['armour'], drop: 'heavy', desc: 'Thick in front, slow to die, one very big gun. Keep its nose to them. The roof gun fires long bursts at squads. Drives through fences and small buildings.' },
  walker: { id: 'walker', name: 'Golem Walking Tank', enemyName: 'Golem Walking Tank', short: 'GLM', only: 1, shelved: true, cls: 'heavy', cost: 900, hp: 1750, speed: 8.6, turn: 1.5, radius: 3.6, sight: 118, armour: [0.58, 0.9, 1.5],
    weapons: [{ ...gun120(205, 5.6, 135), name: 'Arm cannon' }, { ...mg(20, 112, 0.35), reload: 1.2, burst: 14, name: 'Rotary arm gun', mount: 'turret' }], abilities: [], roles: [], drop: 'none', desc: 'Two legs, no crew. A railgun on one arm and a spinning laser on the other. Slow, very hard to stop, and it walks through fences and small buildings. The Pact has one at a time, called in from orbit.' },
  m1a1: { id: 'm1a1', name: 'M1A1 Abrams (Reserve)', enemyName: 'Volk-M (Reserve)', short: 'RSV', shelved: true, cls: 'heavy', cost: 600, hp: 1080, speed: 12, turn: 1.25, radius: 4.6, sight: 95, armour: [0.66, 1.1, 1.95],
    weapons: [gun120(185, 6), { ...mg(5, 85, 0.2), name: 'Coaxial MG' }], abilities: ['smoke'], roles: ['armour'], drop: 'heavy', desc: 'Pulled from reserve stock. Cheaper, thinner, still a tank.' },
  m113: { id: 'm113', name: 'M113AS4', enemyName: 'Tarn Carrier', short: '113', shelved: true, cls: 'light', cost: 125, hp: 420, speed: 12, turn: 1.6, radius: 3.6, sight: 95, armour: [0.88, 1.1, 1.4],
    weapons: [{ ...mg(7, 90, 0.3), name: '.50 cal turret' }], abilities: ['smoke'], roles: ['infantry', 'armour', 'support'], carry: 1, drop: 'chute', desc: 'Old, slow and cheap. Gets a squad there.' },
  huntsman: { id: 'huntsman', name: 'AS9 Huntsman', enemyName: 'Molot Howitzer', short: 'ART', cls: 'light', cost: 600, hp: 560, speed: 10.5, turn: 1.2, radius: 4.6, sight: 80, armour: [0.85, 1.15, 1.55],
    weapons: [{ ...mg(4, 70, 0.2), name: 'Roof MG' }], abilities: [], roles: ['support'], arty: true, drop: 'heavy', desc: 'Shells any spot across the map. Rounds take time to land, firing gives it away, and it is helpless up close. Keep it back and keep it moving.' },
  as10: { id: 'as10', name: 'AS10 Resupply', enemyName: 'Ammunition Carrier', short: 'AMO', shelved: true, cls: 'light', cost: 200, hp: 560, speed: 11, turn: 1.3, radius: 4.2, sight: 70, armour: [0.85, 1.15, 1.55],
    weapons: [], abilities: ['smoke'], roles: ['support'], resupply: true, drop: 'heavy', desc: 'Guns and launchers nearby reload twice as fast.' },
  nasams: { id: 'nasams', name: 'Hawkei NASAMS', enemyName: 'Sokol Air Defence', short: 'SAM', cls: 'light', cost: 450, hp: 360, speed: 17, turn: 2, radius: 3.4, sight: 160, armour: [0.95, 1.15, 1.4],
    weapons: [{ name: 'AIM-120', kind: 'sam', dmg: 360, reload: 6.5, range: 235, speed: 130, acc: 0.9, vs: { inf: 0, light: 0, heavy: 0, air: 1, struct: 0 }, mount: 'turret' }], abilities: ['overwatch'], roles: ['support'], drop: 'chute', desc: 'Shuts the sky for 235 metres around. Aircraft inside its ring are tracked and shoot worse. Helpless against anything on the ground.' },
  swarm: { id: 'swarm', name: 'Drone Swarm Truck', enemyName: 'Drone Swarm Truck', short: 'SWM', cls: 'light', cost: 420, hp: 620, speed: 15, turn: 1.4, radius: 4.8, sight: 100, armour: [0.9, 1.1, 1.4], only: 0,
    weapons: [{ ...mg(5, 85, 0.3), name: 'Cab machine gun' }], abilities: ['release'], roles: ['support'], drop: 'heavy', desc: 'One container, one launch, 96 drones. Get it close and pick your moment: there is no second load. Afterwards the empty truck leaves.' },
  aegis: { id: 'aegis', name: 'Aegis Projector', enemyName: 'Aegis Projector', short: 'AEG', only: 1, cls: 'light', cost: 260, hp: 640, speed: 14, turn: 1.6, radius: 4.2, sight: 95, armour: [0.9, 1.1, 1.4],
    weapons: [{ ...mg(5, 85, 0.3), name: 'Cab machine gun' }], abilities: ['dome', 'smoke'], roles: ['support'], drop: 'heavy', desc: 'Throws a shield dome over whoever is near it. Kill it first, get inside the dome, or shoot the dome until it bursts.' },
  hercules: { id: 'hercules', name: 'M88A2 Hercules', enemyName: 'Recovery Tractor', short: 'REC', cls: 'heavy', cost: 350, hp: 1300, speed: 12, turn: 1.3, radius: 4.4, sight: 80, armour: [0.65, 0.95, 1.35],
    weapons: [{ ...mg(4, 70, 0.2), name: '.50 cal' }], abilities: ['overdrive', 'smoke'], roles: ['support'], repair: 34, drop: 'heavy', desc: 'Repairs and recovers armour. Drives through fences and small buildings.' },
  apache: { id: 'apache', name: 'AH-64E Apache', enemyName: 'Kestrel Jump Jet', short: 'APH', cls: 'air', cost: 700, hp: 775, speed: 27, turn: 1.9, radius: 5, sight: 135, armour: [0.9, 1, 1.25],
    weapons: [{ name: 'Hellfire', kind: 'missile', dmg: 225, reload: 6, range: 150, speed: 90, acc: 0.95, vs: { inf: 0.15, light: 1, heavy: 1, air: 0, struct: 0.5 }, mount: 'free' }, { name: '30 mm chain gun', kind: 'auto', dmg: 13, reload: 0.5, range: 110, speed: 0, acc: 0.75, vs: { inf: 0.9, light: 0.7, heavy: 0.1, air: 0, struct: 0.15 }, mount: 'free' }],
    abilities: ['rocketrun', 'flares'], roles: ['air'], drop: 'fly', desc: 'Comes in low, empties its racks into everything near the target, and leaves before the anti-air wakes up. Nothing it carries can hit an aircraft: bring a Tiger for that.' },
  blackhawk: { id: 'blackhawk', name: 'UH-60M Black Hawk', enemyName: 'Heron Transport', short: 'UH60', shelved: true, cls: 'air', cost: 350, hp: 520, speed: 31, turn: 2.1, radius: 5, sight: 120, armour: [0.95, 1, 1.2],
    weapons: [{ ...mg(6.5, 95, 0.3), name: 'Door guns' }], abilities: ['flares'], roles: ['air'], carry: 2, drop: 'fly', desc: 'Moves two squads across the map in seconds.' },
  tiger: { id: 'tiger', name: 'ARH Tiger', enemyName: 'Talon Interceptor', short: 'TGR', cls: 'air', cost: 440, hp: 640, speed: 31, turn: 2.1, radius: 4.8, sight: 150, armour: [0.9, 1, 1.25],
    weapons: [{ name: 'Mistral', kind: 'sam', dmg: 230, reload: 6.5, range: 200, speed: 135, acc: 0.92, vs: { inf: 0, light: 0, heavy: 0, air: 1, struct: 0 }, mount: 'free' }, { name: '30 mm nose gun', kind: 'auto', dmg: 16, reload: 0.5, range: 118, speed: 0, acc: 0.76, vs: { inf: 0.9, light: 0.8, heavy: 0.1, air: 0.9, struct: 0.15 }, mount: 'free' }, { name: 'Radar-homing missile', kind: 'missile', radar: true, dmg: 250, reload: 13, range: 250, speed: 120, acc: 0.95, vs: { inf: 0.45, light: 1, heavy: 0.6, air: 0, struct: 1 }, mount: 'free' }],
    abilities: ['flares'], roles: ['air'], drop: 'fly', desc: 'The best aircraft killer in the air: far-reaching Mistrals, and a radar-homing missile for the anti-air on the ground. Not for tanks.' },
  littlebird: { id: 'littlebird', name: 'MH-6 Little Bird', enemyName: 'Hunter-Killer', short: 'LBD', cls: 'air', cost: 260, hp: 400, speed: 35, turn: 2.5, radius: 3.6, sight: 175, armour: [0.95, 1, 1.2],
    weapons: [{ ...mg(13, 100, 0.45), name: 'Twin miniguns' }], abilities: ['lase', 'flares'], roles: ['air'], reveal: 0.6, drop: 'fly', desc: 'Small, quick eyes in the sky. Marks targets for everyone else and strafes squads.' },
  crew: { id: 'crew', name: 'Vehicle Crew', enemyName: 'Vehicle Crew', short: 'CRW', shelved: true, cls: 'inf', cost: 30, hp: 130, speed: 5.4, turn: 9, radius: 1.8, sight: 70, armour: [1, 1, 1], crew: true,
    weapons: [{ name: 'Service pistols', kind: 'bullet', dmg: 2.4, reload: 0.6, range: 48, speed: 0, acc: 0.7, vs: { inf: 1, light: 0.05, heavy: 0, air: 0.03, struct: 0.01 }, mount: 'free' }], abilities: [], roles: [], squad: 3, drop: 'none', desc: 'Out of a burning vehicle with pistols and nothing else.' },
  fort_mg: { id: 'fort_mg', name: 'MG Position', enemyName: 'MG Position', short: 'MG', cls: 'struct', cost: 60, hp: 360, speed: 0, turn: 0, radius: 2.4, sight: 95, armour: [0.8, 1, 1.2],
    weapons: [{ ...mg(8, 95, 0.4), mount: 'free' }], abilities: [], roles: [], fort: true, drop: 'none', desc: '' },
  fort_at: { id: 'fort_at', name: 'AT Position', enemyName: 'AT Position', short: 'AT', cls: 'struct', cost: 90, hp: 380, speed: 0, turn: 0, radius: 2.4, sight: 100, armour: [0.8, 1, 1.2],
    weapons: [{ name: 'AT launcher', kind: 'missile', dmg: 150, reload: 8, range: 120, speed: 75, acc: 0.9, vs: { inf: 0.1, light: 1, heavy: 1, air: 0, struct: 0.3 }, mount: 'free' }], abilities: [], roles: [], fort: true, drop: 'none', desc: '' },
  fort_aa: { id: 'fort_aa', name: 'AA Position', enemyName: 'AA Position', short: 'AA', cls: 'struct', cost: 90, hp: 320, speed: 0, turn: 0, radius: 2.4, sight: 130, armour: [0.8, 1, 1.2],
    weapons: [{ name: 'AA launcher', kind: 'sam', dmg: 130, reload: 6.5, range: 150, speed: 120, acc: 0.8, vs: { inf: 0, light: 0, heavy: 0, air: 1, struct: 0 }, mount: 'free' }], abilities: [], roles: [], fort: true, drop: 'none', desc: '' },
};

/** Round 4 vote: every direct-fire weapon fires half as often and hits 2.6 times as hard. The table above keeps the old figures so the unit-to-unit balance stays readable. */
export const SLOWER = 2, HARDER = 2.6;
/** Round 20: everything fires less often again and hits harder. Guns that chatter wait 60% longer, guns that thump 25% longer, and each shot carries all it lost and `gain` more. */
/** Round 22: slower once more. A burst, then a long breath. */
export const WEIGHT = { quick: 2.1, slow: 1.5, under: 3, gain: 1.1 };
export const weighty = (w: Weapon): Weapon => { const k = w.reload < WEIGHT.under ? WEIGHT.quick : WEIGHT.slow; return w.dmg > 0 ? { ...w, reload: w.reload * k, dmg: w.dmg * k * WEIGHT.gain } : w; };
export function heavier(d: UnitDef) { d.weapons = d.weapons.map(w => weighty({ ...w, reload: w.reload * SLOWER, dmg: w.dmg * HARDER })); }
for (const d of Object.values(UNITS)) heavier(d);
/** Round 5 vote: fewer fighting vehicles, each half as tough again and half as hard-hitting again, for about a fifth more points. What is meant to stop them grows by less. */
for (const [id, a] of Object.entries(CARRIES)) UNITS[id].abilities = [...UNITS[id].abilities, a];
export const PUNCH: Record<string, [hp: number, dmg: number, cost: number]> = { abrams: [1.5, 1.75, 850], walker: [1.35, 1.6, 900], m1a1: [1.5, 1.5, 700], redback: [1.5, 1.5, 800], boxer: [1.5, 1.5, 600], apache: [1.5, 1.7, 850], at: [1.1, 1.54, 250], nasams: [1.2, 1.15, 500], fort_at: [1.3, 1.4, 90], fort_aa: [1.3, 1.25, 90], fort_mg: [1.3, 1, 60] };
for (const [id, [h, k, cost]] of Object.entries(PUNCH)) { const d = UNITS[id]; d.hp = Math.round(d.hp * h); d.cost = cost; d.weapons = d.weapons.map(w => ({ ...w, dmg: w.dmg * k })); }

/** Everything moves a little slower than the table says, and vehicles turn a little heavier. Weapons are untouched. */
export const PACE = { inf: 0.92, light: 0.8, heavy: 0.82, air: 0.82, struct: 1 };
for (const d of Object.values(UNITS)) { d.speed = Math.round(d.speed * PACE[d.cls] * 10) / 10; if (d.cls === 'light' || d.cls === 'heavy') d.turn *= 0.9; }

/** Round 10: everything lasts a little longer. Dogs that blow up and dug-in positions stay as they were. */
export const TOUGH = 1.22;
for (const d of Object.values(UNITS)) if (!d.fort && !d.bomb && !d.crew) d.hp = Math.round(d.hp * TOUGH);
/** Round 14 vote: armed aircraft are fearsome and thin-skinned. Same rate of fire, a quarter more damage from everything they carry, a quarter less health. */
export const FEARSOME = { ids: ['apache', 'tiger', 'littlebird'], dmg: 1.25, hp: 0.75 };
for (const id of FEARSOME.ids) { const d = UNITS[id]; d.hp = Math.round(d.hp * FEARSOME.hp); d.weapons = d.weapons.map(w => ({ ...w, dmg: w.dmg * FEARSOME.dmg })); }

/** Round 14: crews see a fifth further than the table says. Weapons reach no further. */
export const EYES = 1.2;
for (const d of Object.values(UNITS)) d.sight = Math.round(d.sight * EYES);

/** What a commander pays for a unit from another class. */
export const SURCHARGE = 1.4;
/** Set by sides.ts: what one side pays, as a share of the listed price. */
export const DISCOUNT: [Record<string, number>, Record<string, number>] = [{}, {}];
export function priceFor(id: string, role: Role, team: 0 | 1 = 0): number | null {
  const d = UNITS[id], k = DISCOUNT[team][id] ?? 1;
  if (d.fort || d.shelved || (d.only !== undefined && d.only !== team)) return null;
  if (d.roles.includes(role)) return Math.round(d.cost * k);
  return d.roles.length ? Math.round((d.cost * k * SURCHARGE) / 5) * 5 : null;
}
/** What a squad can ride to the fight in. One comes at half price, and without the charge for another class, with every squad in the same order. */
export const RIDES = ['ute', 'bushmaster'], RIDE_OFF = 0.5;
/** What a whole order costs. */
export function orderCost(ids: readonly string[], role: Role, team: 0 | 1 = 0): number {
  let squads = ids.filter(i => UNITS[i].cls === 'inf' && !UNITS[i].beast).length, sum = 0; for (const id of ids) { const p = priceFor(id, role, team); if (p === null) continue; if (RIDES.includes(id) && !(id === 'ute' && team === 1) && squads > 0) { squads--; sum += Math.min(p, Math.round((UNITS[id].cost * (DISCOUNT[team][id] ?? 1) * RIDE_OFF) / 5) * 5); } else sum += p; } return sum;
}
/** Ready-made groups for one click in the buy panel, by class and side. */
export interface Group { name: string; ids: string[]; why: string }
export const GROUPS: Record<Role, [Group[], Group[]]> = {
  infantry: [
    [{ name: 'Hold a point', ids: ['at', 'militia', 'ute'], why: 'Stops tanks and squads. Both ride in.' }, { name: 'Tank hunters', ids: ['at', 'at', 'ute'], why: 'Two Javelin squads on two utes.' }, { name: 'Watch and guard', ids: ['recon', 'manpad', 'ute'], why: 'Eyes on the ground and the sky.' }],
    [{ name: 'Hold a point', ids: ['at', 'manpad', 'bushmaster', 'bushmaster'], why: 'Stops tanks and aircraft. Both ride in.' }, { name: 'Tank hunters', ids: ['at', 'at', 'bushmaster', 'bushmaster'], why: 'Two rail lances, a carrier each.' }, { name: 'Hunting party', ids: ['recon', 'gundingo', 'bushmaster'], why: 'A marksman with a hound to flush them out.' }]],
  armour: [
    [{ name: 'Tank and escort', ids: ['abrams', 'ute'], why: 'The utes look ahead, the tank does the work.' }, { name: 'Fast flank', ids: ['boxer', 'ute'], why: 'Round the side before they turn.' }],
    [{ name: 'Tank and escort', ids: ['abrams', 'ute'], why: 'A scout robot finds them for the tank.' }, { name: 'Fast flank', ids: ['boxer', 'ute'], why: 'Round the side before they turn.' }]],
  air: [
    [{ name: 'Hunter pair', ids: ['apache', 'littlebird'], why: 'One finds and marks, one kills.' }, { name: 'Sky guard', ids: ['tiger', 'littlebird'], why: 'Clears their aircraft and air defence.' }],
    [{ name: 'Hunter pair', ids: ['apache', 'littlebird'], why: 'One finds and marks, one kills.' }, { name: 'Sky guard', ids: ['tiger', 'littlebird'], why: 'Clears their aircraft and air defence.' }]],
  support: [
    [{ name: 'Backbone', ids: ['nasams', 'hercules'], why: 'Covers the sky and mends the armour.' }, { name: 'One big punch', ids: ['swarm', 'hercules'], why: '96 drones, then repairs.' }],
    [{ name: 'Backbone', ids: ['nasams', 'hercules'], why: 'Covers the sky and mends the armour.' }, { name: 'Shield wall', ids: ['aegis', 'hercules'], why: 'A dome to fight under, and repairs.' }]],
};
/** Four to a class: armour, infantry (one kind of dog each), air, support. */
export const BUY_ORDER = ['abrams', 'boxer', 'ute', 'bushmaster', 'at', 'manpad', 'recon', 'militia', 'dingo', 'gundingo', 'apache', 'tiger', 'littlebird', 'nasams', 'huntsman', 'hercules', 'swarm', 'aegis'];

// ---------------------------------------------------------------- artillery fire missions
export type MissionType = 'standard' | 'concentrated' | 'rolling' | 'smoke' | 'illum' | 'suppress' | 'phos';
export interface FireMission { id: MissionType; name: string; shells: number; radius: number; interval: number; dmg: number; blast: number; aim: number; cd: number; line?: boolean; desc: string; }
export const FIRE_MISSIONS: Record<MissionType, FireMission> = {
  standard:     { id: 'standard', name: 'Fire', shells: 1, radius: 2, interval: 1, dmg: 330, blast: 15, aim: -1.6, cd: 2.4, desc: 'One click, one heavy round. The count at the mark says when it lands, and the next click can go in as soon as the gun has loaded. Whoever is near it is pinned: slower to move and to shoot back.' },
  concentrated: { id: 'concentrated', name: 'Concentrated barrage', shells: 6, radius: 15, interval: 1.1, dmg: 245, blast: 12, aim: 7, cd: 28, desc: 'As tight as these guns get. Flattens one building. Longer to aim.' },
  rolling:      { id: 'rolling', name: 'Rolling barrage', shells: 11, radius: 16, interval: 1.4, dmg: 165, blast: 13, aim: 5, cd: 30, line: true, desc: 'Drag a line. Rounds walk along it.' },
  phos:         { id: 'phos', name: 'White phosphorus', shells: 5, radius: 15, interval: 0.8, dmg: 45, blast: 8, aim: 3, cd: 9, desc: 'Click a spot. A burning white cloud that drives infantry out of cover and lingers. Does little to armour.' },
  smoke:        { id: 'smoke', name: 'Smoke', shells: 4, radius: 14, interval: 0.4, dmg: 0, blast: 0, aim: 2.5, cd: 16, desc: 'Blocks line of sight for 25 seconds.' },
  illum:        { id: 'illum', name: 'Illumination', shells: 1, radius: 2, interval: 0.4, dmg: 0, blast: 0, aim: 2, cd: 12, desc: 'Lights up and reveals an area for 30 seconds.' },
  suppress:     { id: 'suppress', name: 'Suppression', shells: 15, radius: 46, interval: 1.2, dmg: 40, blast: 13, aim: 3, cd: 22, desc: 'Light rounds, wide area. Halves enemy fire and speed.' },
};
/** What the guns load: a barrage, a burning round and smoke, on F, R and C. The story missions keep the full list. */
export const gunRounds = (mission: boolean): MissionType[] => (mission ? ['standard', 'concentrated', 'rolling', 'smoke', 'illum', 'suppress'] : ['standard', 'phos', 'smoke']);
export const gunKey = (key: string, mission: boolean): MissionType => (key === 'F' ? 'standard' : key === 'C' ? 'smoke' : gunRounds(mission)[1]);
export const roundName = (id: MissionType, team: number) => (id === 'phos' && team === 1 ? 'Incendiary rounds' : FIRE_MISSIONS[id].name);
/** The burning round: seconds each cloud lasts, and what a second inside costs a squad and anything else. */
export const PHOS = { secs: 14, inf: 40, other: 6 };
/** Nearer than this the guns cannot reach. */
export const GUN_MIN = 90;

// ---------------------------------------------------------------- tactical support menu
/** Round 4 vote: about a third as many area strikes, each heavier and with a longer warning. */
export const STRIKE_DMG = 1.5;
for (const m of Object.values(FIRE_MISSIONS)) if (m.dmg > 0) { m.cd *= 3; m.aim += 3; m.dmg *= STRIKE_DMG * 1.35; m.blast *= 1.2; }

export type SupportId = 'lowpass' | 'cessna' | 'bushfire' | 'buster' | 'fuelair' | 'seastrike' | 'drone' | 'smoke' | 'supplies' | 'airborne' | 'repair' | 'arty' | 'gunships' | 'precision' | 'rod' | 'lance' | 'heavyarty' | 'rockets' | 'gunrun' | 'carpet' | 'ion' | 'shrikerun' | 'emp' | 'subsoil' | 'ghostbat' | 'nuke' | 'skylance' | 'pods' | 'mend' | 'brigade' | 'walker';
export interface SupportDef { id: SupportId; name: string; cost: number; delay: number; radius: number; tier: 0 | 1 | 2 | 3; line?: boolean; /** two clicks: who, then where */ two?: boolean; /** metres of line it covers, 180 if not given */ len?: number; /** the one side that has it */ only?: 0 | 1; cd: number; desc: string; hostile: boolean; /** the Pact's own version of a job both sides do */ /** the figures below are final: no surcharge for being hostile */ set?: boolean; /** kept for the story missions, not on the menu */ shelved?: boolean; pact?: { name: string; desc: string; /** its price, when the job is a bigger one */ cost?: number }; }
export const SUPPORT: Record<SupportId, SupportDef> = {
  drone:     { id: 'drone', name: 'Recon drone', cost: 3, delay: 4, radius: 95, tier: 0, cd: 15, hostile: false, desc: 'Watches a wide area for a minute. Unarmed.', pact: { name: 'Shrike drone', cost: 6, desc: 'Armed. Circles high for 45 seconds and shows you the area. It locks on to the dearest target for three seconds, then drops a rail dart. Smoke or a building breaks the lock.' } },
  smoke:     { id: 'smoke', name: 'Smoke screen', cost: 4, delay: 5, radius: 26, tier: 0, cd: 15, hostile: false, desc: 'Wide smoke screen for 25 seconds.', pact: { name: 'Black fog', desc: 'Wide screen that blinds eyes and sensors for 25 seconds.' } },
  lowpass:   { id: 'lowpass', only: 0, name: 'Low pass', cost: 6, delay: 4, radius: 24, tier: 0, line: true, len: 260, cd: 40, hostile: true, set: true, desc: 'Drag a line. An F-35 goes supersonic at rooftop height. Nobody dies, but squads in the open scatter, go to ground and shoot badly for 8 seconds. Follow it in.', pact: { name: 'Screamer', desc: 'Drag a line. A Pact jet goes supersonic at rooftop height. Squads in the open scatter, go to ground and shoot badly for 8 seconds. Follow it in.' } },
  cessna:    { id: 'cessna', only: 0, name: 'Cessna full of C4', cost: 12, delay: 10, radius: 21, tier: 0, cd: 45, hostile: true, set: true, desc: 'No pilot, no plan B. It putters in over the trees for 10 seconds and lands exactly where you clicked. Anti-air can bring it down short. If nothing does, a building goes.', pact: { name: 'Courier', desc: 'A cargo drone carrying nothing but explosive. It takes 11 seconds to arrive. Anti-air can bring it down short.' } },
  bushfire:  { id: 'bushfire', only: 0, name: 'Bushfire napalm', cost: 14, delay: 7, radius: 14, tier: 1, line: true, len: 110, cd: 75, hostile: true, set: true, desc: 'Drag a line. Napalm lights 110 metres of it, then the wind takes over. It runs fast through grass, crops and trees, burns whoever stays and hides whoever is behind it. It does not care whose side you are on.', pact: { name: 'Burn line', desc: 'Drag a line. Incendiaries light 110 metres of it, then the wind takes over. It runs fast, burns whoever stays and hides whoever is behind it, on either side.' } },
  buster:    { id: 'buster', only: 1, name: 'Deep rod', cost: 18, delay: 6, radius: 17, tier: 1, cd: 60, hostile: true, set: true, desc: 'One long tungsten rod, dropped from orbit. No warhead and no fire: a white line down the sky, then a hole. It lands exactly where you clicked, straight through a building and whatever is under it.' },
  fuelair:   { id: 'fuelair', only: 0, name: 'Fuel-air bomb', cost: 26, delay: 11, radius: 56, tier: 2, cd: 90, hostile: true, set: true, desc: 'A mist spreads for two seconds, then the air itself burns. Cover does not help. Hard to time: anything moving is gone before it lights.', pact: { name: 'Plasma bloom', desc: 'A violet mist spreads for two seconds, then the air itself burns. Cover does not help. Hard to time against anything that moves.' } },
  seastrike: { id: 'seastrike', only: 0, name: 'Naval strike', cost: 30, delay: 12, radius: 115, tier: 2, cd: 100, hostile: true, set: true, desc: 'The big guns of a ship over the horizon, the old way: three shells at a time for half a minute, anywhere in a huge circle. Nobody can say where the next one lands, and every one takes a house with it. Nothing can stop it.' },
  supplies:  { id: 'supplies', shelved: true, name: 'Emergency supplies', cost: 5, delay: 9, radius: 32, tier: 0, cd: 25, hostile: false, desc: 'Parachute crate. Heals and speeds reloads nearby.', pact: { name: 'Power cell drop', desc: 'A charged cell. Mends armour and speeds reloads nearby.' } },
  airborne:  { id: 'airborne', shelved: true, name: 'Airborne infantry', cost: 7, delay: 9, radius: 16, tier: 0, cd: 45, hostile: false, desc: 'Two rifle squads and an AT squad, dropped anywhere you can see.', pact: { name: 'Drop troops', desc: 'Line infantry, tank hunters and a Fenrir hound, dropped anywhere you can see.' } },
  repair:    { id: 'repair', shelved: true, name: 'Emergency repairs', cost: 16, delay: 6, radius: 28, tier: 0, cd: 75, hostile: false, desc: 'Restores half the health of every vehicle in the area.', pact: { name: 'Repair swarm', desc: 'Small machines restore half the health of every vehicle in the area.' } },
  arty:      { id: 'arty', shelved: true, name: 'Artillery barrage', cost: 10, delay: 8, radius: 46, tier: 0, only: 0, cd: 25, hostile: true, desc: 'Off-map battery. Thirteen rounds over twenty seconds, scattered wide.' },
  ion:       { id: 'ion', shelved: true, name: 'Ion barrage', cost: 10, delay: 8, radius: 46, tier: 0, only: 1, cd: 25, hostile: true, desc: 'Bolts from orbit, a couple of dozen over eighteen seconds, scattered wide.' },
  gunships:  { id: 'gunships', shelved: true, name: 'Gunship support', cost: 12, delay: 8, radius: 50, tier: 1, cd: 45, hostile: false, desc: 'Two Apaches on station for 50 seconds.', pact: { name: 'Kestrel pair', desc: 'Two Kestrel gunships on station for 50 seconds.' } },
  precision: { id: 'precision', shelved: true, name: 'Precision air strike', cost: 9, delay: 7, radius: 15, tier: 0, only: 0, cd: 15, hostile: true, desc: 'One F-35, one bomb, a few metres either way. Kills whatever is under it.' },
  rod:       { id: 'rod', shelved: true, name: 'Kinetic strike', cost: 9, delay: 7, radius: 15, tier: 0, only: 1, cd: 15, hostile: true, desc: 'One tungsten rod from orbit, a few metres either way. Kills whatever is under it.' },
  lance:     { id: 'lance', shelved: true, name: 'Orbital lance', cost: 20, delay: 9, radius: 15, tier: 2, only: 1, line: true, len: 150, cd: 30, hostile: true, desc: 'A beam from orbit wanders along 150 metres for seven seconds, burning as it goes.' },
  heavyarty: { id: 'heavyarty', shelved: true, name: 'Heavy artillery', cost: 18, delay: 9, radius: 62, tier: 1, only: 0, cd: 40, hostile: true, desc: 'Sixteen very heavy rounds over half a minute, across a very wide area.' },
  skylance:  { id: 'skylance', only: 1, name: 'Orbital lance', cost: 24, delay: 7, radius: 9, tier: 2, cd: 90, hostile: true, set: true, desc: 'A beam from orbit burns for seven seconds. It opens on the strongest enemy near your mouse, then goes on to the next, at a walking pace: whoever is moving can get clear.' },
  pods:      { id: 'pods', only: 1, name: 'Drop pods', cost: 14, delay: 5, radius: 15, tier: 0, cd: 80, hostile: true, set: true, desc: 'Two pods slam down anywhere you can see and crush what is underneath. Each carries a squad of heavy infantry in powered armour, who fight for a hundred seconds.' },
  mend:      { id: 'mend', only: 1, name: 'Repair swarm', cost: 12, delay: 3, radius: 30, tier: 0, cd: 60, hostile: false, desc: 'Small machines pour out of the sky and restore half the health of every vehicle in the area, in the middle of a fight. They get wrecks going too.' },
  brigade:   { id: 'brigade', only: 0, two: true, name: 'The Light Brigade', cost: 16, delay: 4, radius: 20, tier: 1, cd: 100, hostile: false, desc: 'Click a group of your troops, then anywhere on the map. Four seconds later they are there: scattered, and finding their feet for a moment. Vehicles go too.' },
  rockets:   { id: 'rockets', name: 'Rail storm', cost: 15, delay: 9, radius: 100, tier: 1, only: 1, cd: 25, hostile: true, desc: 'A long salvo: thirty tungsten rods from orbit, one after another for half a minute, across a very wide area. No aim to speak of. Whoever is under it is pinned, and each one goes deep.' },
  walker:    { id: 'walker', only: 1, name: 'Golem walking tank', cost: 30, delay: 6, radius: 9, tier: 2, cd: 150, hostile: true, set: true, desc: 'A walking tank, dropped from orbit anywhere you can see. A railgun on one arm, a spinning laser on the other, and it is yours to command until somebody stops it. One on the field at a time.' },
  gunrun:    { id: 'gunrun', name: 'Warthog gun run', cost: 9, delay: 3, radius: 8, tier: 1, only: 0, line: true, len: 140, cd: 15, hostile: true, desc: 'Click the middle of the run, then turn it any way you like. Six seconds later an A-10 rakes 140 metres of it. Wrecks armour on the line and nothing beside it, so lead what moves.' },
  shrikerun:     { id: 'shrikerun', name: 'Shrike run', cost: 9, delay: 3, radius: 9, tier: 1, only: 1, line: true, len: 140, cd: 15, hostile: true, desc: 'Click the middle of the run, then turn it any way you like. Six seconds later two Shrike drones burn 140 metres of it with a cutting beam. Lead what moves.' },
  carpet:    { id: 'carpet', shelved: true, name: 'Carpet strike', cost: 20, delay: 11, radius: 26, tier: 2, only: 0, line: true, len: 200, cd: 30, hostile: true, desc: 'Drag a line. Heavy bombs scattered along 200 metres of it.' },
  subsoil:   { id: 'subsoil', only: 1, name: 'Sub-soil strike', cost: 180, delay: 12, radius: 78, tier: 3, cd: 180, hostile: true, set: true, desc: 'The last word. Seven rods go deep and stay quiet. Three seconds later the ground swells, then drops out from under everything in the circle and leaves a crater a hundred metres across. Paid from the shared team fund.' },
  emp:       { id: 'emp', shelved: true, name: 'Blackout pulse', cost: 180, delay: 18, radius: 230, tier: 3, only: 1, cd: 180, hostile: true, set: true, desc: 'The last word. Enemy aircraft fall, enemy vehicles sit dead for half a minute, and nobody on their side can call support for 45 seconds. Paid from the shared team fund.' },
  ghostbat:  { id: 'ghostbat', name: 'Ghost Bat wing', cost: 180, delay: 10, radius: 200, tier: 3, only: 0, cd: 180, hostile: true, set: true, desc: 'The last word. Three uncrewed jets come in together, flat out, dip to the ground at your mark, put eighteen missiles into the dearest enemies in the circle and are gone. One pass. Kill the air defence first. Smoke, houses and trees hide what is under them. Paid from the shared team fund.' },
  nuke:      { id: 'nuke', shelved: true, name: 'Tactical nuclear strike', cost: 180, delay: 22, radius: 120, tier: 3, only: 0, set: true, cd: 180, hostile: true, desc: 'Allied release required. Paid from the shared team fund.' },
};
for (const s of Object.values(SUPPORT)) if (s.hostile && !s.set) { s.cost = Math.round(s.cost * 1.6); s.cd *= 3; s.delay += 3; }
/** Each side's answer to the other: [Australia, Pact]. */
export const PAIRED: Record<'barrage' | 'point' | 'heavy' | 'run' | 'line', [SupportId, SupportId]> = { barrage: ['arty', 'ion'], point: ['precision', 'rod'], heavy: ['heavyarty', 'rockets'], run: ['gunrun', 'shrikerun'], line: ['carpet', 'lance'] };
/** Each side's last weapon: Australia's Ghost Bats, the Pact's sub-soil strike. The nuclear strike and the pulse are only in the story now. Both are paid for by the whole team and share one long wait. */
export const FINAL: [SupportId, SupportId] = ['ghostbat', 'subsoil']; export const isFinal = (id: string) => id === 'nuke' || id === 'subsoil' || id === 'emp' || id === 'ghostbat';
/** A support as one side knows it. */
export const supportAs = (id: SupportId, team: number): { name: string; desc: string } => (team === 1 && SUPPORT[id].pact) || SUPPORT[id];
/** What one side pays for a support. */
export const supportCost = (id: SupportId, team: number): number => (team === 1 ? SUPPORT[id].pact?.cost : undefined) ?? SUPPORT[id].cost;
/** The orbital lance: seconds on the ground, and where it is after a share k of them. It wanders as it goes. */
export const LANCE_S = 7.2;
export function lanceAt(s: { x: number; z: number; x2: number; z2: number }, k: number): [number, number] { const dx = s.x2 - s.x, dz = s.z2 - s.z, L = Math.hypot(dx, dz) || 1, o = Math.sin(k * 11 + s.x) * 5 + Math.sin(k * 23 + s.z) * 3; return [s.x + dx * k - (dz / L) * o, s.z + dz * k + (dx / L) * o]; }
export const TIER_TIME = [0, 240, 480, 690]; // seconds until each escalation level opens
