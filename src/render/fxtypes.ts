/** Particle effects are lists of emitters. One effect = all its emitters fired at one point. */
export type Sprite = 'puff' /* soft lit smoke */ | 'fire' /* a rolling ball of burning fuel */ | 'flame' /* licking tongues standing on what burns */ | 'spark' /* thin streak along velocity */ | 'dust' /* low wispy */ | 'debris' /* hard dark chip */ | 'ring' /* flat ground ring */ | 'flash' /* star glow */ | 'ember';
export interface Emitter {
  sprite: Sprite;
  n: number;                              // particles (at effect scale 1)
  life: [number, number];                 // seconds, min..max
  size: [number, number];                 // metres: start radius, end radius
  speed: [number, number];                // m/s
  dir: 'sphere' | 'hemi' /* upper half */ | 'up' | 'disc' /* outward along ground */ | 'fwd' /* effect's facing direction */ | 'side' /* level, square to the facing direction, half to each side: muzzle brake jets */;
  spread: number;                         // 0 = exactly along dir, 1 = fully random within it
  grav?: number;                          // m/s^2 downwards, negative rises
  drag?: number;                          // velocity lost per second, 0..6
  wind?: number;                          // 0..1 how much the wind carries it
  radius?: number;                        // spawn offset, metres
  height?: number;                        // spawn height offset, metres
  delay?: [number, number];               // seconds after the effect starts
  color: [number, number, number][];      // [t 0..1, sRGB hex, alpha 0..1] keyframes over the particle's life
  glow?: number;                          // >1 is HDR and blooms (fire 3-8, flash 10-30); 0 or undefined = lit by the sun
  spin?: number;                          // rad/s
  // ---- everything below is optional and defaults to the plain behaviour above
  on?: number;                            // only fires on these surfaces: ON.SOIL | ON.HARD | ON.BRICK | ON.WATER | ON.METAL added together
  earth?: number;                         // 0..1 how far the colour turns to that of the ground underneath
  floor?: boolean;                        // starts from the ground below the burst, not from the burst
  soot?: number;                          // fire only: 0 clean flame, 1 a dark-edged fireball that ends as smoke
  boil?: number;                          // m/s^2 of slow churning
  bounce?: number;                        // speed kept after hitting the ground (default 0.25)
  trail?: Emitter; every?: number;        // a moving lump leaves this behind it, once per `every` seconds
  thick?: boolean;                        // never thinned over units: smoke that hides things by the rules
}
/** What a burst goes off on. METAL is a vehicle, BRICK a building. */
export const ON = { SOIL: 1, HARD: 2, BRICK: 4, WATER: 8, METAL: 16 } as const;
export type EffectId = 'muzzle_small' | 'muzzle_tank' | 'muzzle_arty' | 'missile_launch' | 'missile_trail' /* spawned every 0.03 s along the flight */ | 'hit_small' | 'hit_metal' | 'hit_brick' | 'explosion_small' /* 3 m */ | 'explosion_shell' /* tank round, 5 m */ | 'explosion_arty' /* 155 mm, 12 m, earth column */ | 'explosion_bomb' /* 25 m */ | 'explosion_vehicle' | 'explosion_air' | 'emp' | 'building_hit' | 'building_collapse' /* 15 m wide, 6 s of rolling dust */ | 'smoke_screen' /* repeated each 0.4 s while a smoke screen lives, 10 m */ | 'wreck_smoke' /* repeated each 0.15 s */ | 'fire_ground' /* repeated each 0.12 s, 4 m cell */ | 'fire_building' /* repeated each 0.1 s */ | 'dust_wheel' /* repeated behind a moving vehicle */ | 'dust_landing' | 'rotor_wash' | 'exhaust' | 'tree_fall' | 'crate_flare' | 'illum_flare' | 'water_splash' | 'mine';
export interface NukeFrame { white: number /* 0..1 full-screen white */; exposure: number; shock: number /* shock wave radius in metres, 0 = none */; shake: number /* 0..1 */; lightIntensity: number; lightColor: number; lightHeight: number; skyTint: [number, number, number]; skyMix: number /* 0..1 */; muffled: number /* 0..1 audio low-pass */; }
