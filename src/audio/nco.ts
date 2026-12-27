// Your side's senior NCO, on your radio only. Watches how you are going and says so: rarely enough to stay funny, never twice running with the same line.
import type { Ev, World } from '../sim/world'; import { NCO } from './nco-voice'; import type { VoiceLine } from './voice';
export type NcoCue = 'start' | 'lost' | 'kill' | 'bigkill' | 'praise' | 'slaughter' | 'strike' | 'hurry' | 'winning' | 'losing' | 'victory' | 'defeat';
/** Match seconds before the same kind of remark comes again, and how often it is made at all. */
export const CUE: Record<NcoCue, { cd: number; p: number; pri: number }> = { start: { cd: 1e9, p: 1, pri: 3 }, lost: { cd: 30, p: 0.7, pri: 1 }, kill: { cd: 38, p: 0.5, pri: 1 }, bigkill: { cd: 24, p: 0.9, pri: 2 }, praise: { cd: 50, p: 0.7, pri: 1 }, slaughter: { cd: 100, p: 1, pri: 2 }, strike: { cd: 45, p: 0.8, pri: 2 }, hurry: { cd: 120, p: 1, pri: 1 }, winning: { cd: 150, p: 0.6, pri: 2 }, losing: { cd: 150, p: 0.6, pri: 2 }, victory: { cd: 1e9, p: 1, pri: 3 }, defeat: { cd: 1e9, p: 1, pri: 3 } };
export const WHO = ['RSM', 'Sergeant Major'], BIG = 700, GAP = 9, IDLE = 80;
/** Radio calls the NCO may take over, so the two never talk about the same thing. */
const TAKES: Record<string, NcoCue> = { match_start: 'start', unit_lost: 'lost', vehicle_down: 'lost', winning: 'winning', losing: 'losing', victory: 'victory', defeat: 'defeat' };
export class Nco {
  private w: World | null = null; private at: Partial<Record<NcoCue, number>> = {}; private lastT = -99; private losses: number[] = []; private log = 0; private logT = 0; private used = new Map<NcoCue, number[]>();
  constructor(private say: (who: string, text: string, pri: number, clip: string) => void, private rnd: () => number = Math.random) {}
  /** He is there in skirmish and sandbox, for whoever is playing. The story missions have their own voices. */
  private on(w: World, me: number) { if (this.w !== w) { this.w = w; this.at = {}; this.lastT = -99; this.losses = []; this.log = 0; this.logT = w.time; } return me >= 0 && !w.mission; }
  private line(team: number, k: NcoCue): VoiceLine | null { const L = NCO[team]?.[k]; if (!L?.length) return null; let bag = this.used.get(k) ?? []; if (!bag.length) { const last = (this.used.get(('_' + k) as NcoCue) ?? [])[0]; bag = L.map((_, i) => i); for (let i = bag.length - 1; i > 0; i--) { const j = (this.rnd() * (i + 1)) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } if (bag.length > 1 && bag[bag.length - 1] === last) bag.unshift(bag.pop()!); } const i = bag.pop()!; this.used.set(k, bag); this.used.set(('_' + k) as NcoCue, [i]); return L[i % L.length]; }
  cue(w: World, team: number, k: NcoCue): boolean { const c = CUE[k], t = w.time; if (t - (this.at[k] ?? -1e9) < c.cd || (c.pri < 3 && t - this.lastT < (c.pri > 1 ? GAP * 0.6 : GAP)) || this.rnd() > c.p) return false; const l = this.line(team, k); if (!l) return false; this.at[k] = t; this.lastT = t; this.say(WHO[team], l.text, c.pri, l.clip); return true; }
  /** True when he answers this radio call himself, so the ordinary one is dropped. */
  takes(w: World, me: number, team: number, id: string, own: boolean): boolean { const k = TAKES[id]; if (!k || !this.on(w, me) || (k === 'lost' && !own)) return false; return this.cue(w, team, k === 'lost' && this.bad(w) ? 'slaughter' : k); }
  private bad(w: World) { this.losses = this.losses.filter(t => w.time - t < 50); return this.losses.length >= 3; }
  events(evs: Ev[], w: World, me: number, team: number) {
    if (!this.on(w, me)) return;
    for (const e of evs) {
      if (e.t === 'died') { const u = w.units.get(e.u), b = w.units.get(e.by); if (!u || u.def.fort || u.free) continue; if (u.owner === me && !u.def.bomb) this.losses.push(w.time); else if (u.team !== team && b?.owner === me) { if (u.def.cost >= BIG) this.cue(w, team, 'bigkill'); else this.cue(w, team, 'kill'); } }
      else if (e.t === 'result' && e.c === me && e.kills > 0) this.cue(w, team, 'strike');
      else if (e.t === 'points' && e.c === me && / taken$/.test(e.why)) this.cue(w, team, 'praise');
    }
  }
  frame(w: World, me: number, team: number) { if (!this.on(w, me)) return; if (w.log.length !== this.log) { this.log = w.log.length; this.logT = w.time; } if (w.time - this.logT > IDLE && !w.over && this.cue(w, team, 'hurry')) this.logT = w.time; }
}
