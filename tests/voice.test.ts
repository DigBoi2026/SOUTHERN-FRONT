import { describe, expect, it } from 'vitest';
import '../src/exts';
import { PART } from '../src/parts';
import { VOICE } from '../src/audio/voice';
import { PACT_VOICE } from '../src/audio/pact-voice'; import { NCO } from '../src/audio/nco-voice'; import { CUE } from '../src/audio/nco';
import { MAPS } from '../src/sim/maps';
describe('recorded voices', () => {
  /** Round 25: written, on screen, and still to be recorded (no credits left). Take a name out of here when its recording is in. Only Australia calls the wing. */
  const WAITING = ['bats_in', 'bats_kill', 'bats_out', 'bats_lost'];
  const all = Object.values(VOICE[0]).flat();
  it('every line has a clip that holds sound', () => { for (const l of all) { expect(l.clip, l.text).toMatch(/^data:audio\/mpeg;base64,/); expect(l.clip.length, l.text).toBeGreaterThan(5000); } expect(new Set(all.map(l => l.clip)).size).toBe(all.length); });
  it('every radio call has a recording on the Australian side', () => { const miss = Object.keys(PART.radio.RADIO).filter(id => !VOICE[0][id] && id !== 'enemy_arty' && id !== 'x_civilians_out' /* words on screen only */ && !WAITING.includes(id)); expect(miss).toEqual([]); });
  it('our side says the two lines that were asked for, and the enemy is never heard', () => { expect(VOICE[0].under_fire.map(l => l.text)).toContain('Our forces are under attack!'); expect(VOICE[0].winning.map(l => l.text)).toContain('We\'re about to win!'); expect(VOICE[1]).toBeUndefined(); });
  it('every point on the map has taken, lost and contested calls: its own recordings, or a generic one', () => { const names = MAPS.bigeast.make().points.map(p => p.name); for (const n of names) for (const k of ['point_taken', 'point_lost', 'point_contested']) expect((VOICE[0][`${k}:${n}`] ?? VOICE[0][k])?.length ?? 0, `${k}:${n}`).toBeGreaterThan(0); });
  it('the Pact has its own recording of every call, heard only by a Pact player', () => { const miss = Object.keys(PART.radio.RADIO).filter(id => !PACT_VOICE[id] && id !== 'enemy_arty' && !id.startsWith('x_') && !id.startsWith('bats_')); expect(miss).toEqual([]); });
  it('both senior NCOs have a sounding line for every cue, with the lines that were asked for', () => { for (const t of [0, 1]) for (const k of Object.keys(CUE)) { expect(NCO[t][k]?.length, t + k).toBeGreaterThan(1); for (const l of NCO[t][k]) expect(l.clip?.length ?? 0, l.text).toBeGreaterThan(2500); } const say = (t: number) => Object.values(NCO[t]).flat().map(l => l.text).join('|'); for (const q of ['Ah, get fucked!', 'you drongo', 'fuck spiders', 'Chop chop', 'Nice one, mate', 'On ya, champ', 'pool room']) expect(say(0)).toContain(q); for (const q of ['By the book', 'Peasants', 'In the dirt', 'country club membership', 'Kooyong']) expect(say(1)).toContain(q); expect(/digg?in['’g]* it/i.test(say(0) + say(1))).toBe(false); });
  it('no recorded line uses the retired tagline', () => { expect(/digg?in['’g]* it/i.test(all.map(l => l.text).join('\n'))).toBe(false); });
});
