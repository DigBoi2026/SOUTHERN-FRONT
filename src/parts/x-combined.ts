// Best combined action. Keeps a small ledger of who did what to every enemy unit that fell and every point that changed hands, then the
// debrief names the one minute, in one place, where the most different jobs and commanders came together. Changes nothing in the battle.
import type { Ext } from '../sim/ext';
import type { Shell, Unit, World } from '../sim/world';
import { dist } from '../sim/core';
import { brief } from '../sim/maps';
/** in the order a set-piece runs, which is also the order the sentence lists them */
const JOBS = ['transport', 'spotting', 'artillery', 'air', 'airdefence', 'armour', 'infantry', 'repair'] as const;
type Job = (typeof JOBS)[number];
const WINDOW = 60, AREA = 80;
/** damage by one commander doing one job to one victim */ interface Hit { c: number; job: Job; w: number; t: number; /** the unit's name, or the whole phrase for shells and bombs */ how: string; whole: boolean }
/** r is the result it led to, or -1 for help given in the area */ interface Entry { t: number; team: number; c: number; job: Job; x: number; z: number; w: number; how: string; r: number }
interface Result { t: number; team: number; x: number; z: number; v: number; lost: string; point: string }
/** help that only counts once the unit helped goes on to fight or take ground */ interface Due { u: number; e: Entry }
interface St { hits: Map<number, Hit[]>; spot: Map<number, { c: number; t: number }>; /** spotting assist credited this tick, just ahead of the loss it belongs to */ eyes: { c: number; x: number; z: number; t: number }[]; shells: Shell[]; due: Due[]; down: Set<number>; res: Result[]; led: Entry[] }
interface Action { t0: number; t1: number; res: Result[]; picks: Entry[]; jobs: number; cmds: number; score: number }

const a = (u: string) => { const n = u.replace(/ \(.*\)/, ''); return /(Engineers|Sappers|Hunters|Pathfinders|Infantry)$/.test(n) ? `a squad of ${n}` : `${/^([AEIO]|M\d)/.test(n) ? 'an' : 'a'} ${n}`; };
const jobOf = (u: Unit): Job | null => (u.owner < 0 || u.def.fort ? null : u.def.cls === 'inf' ? 'infantry' : u.def.cls === 'air' ? 'air' : u.def.id === 'nasams' ? 'airdefence' : 'armour');
function hit(s: St, v: Unit, c: number, job: Job, w: number, t: number, how: string, whole: boolean) {
  let L = s.hits.get(v.id); if (!L) s.hits.set(v.id, (L = [])); const o = L.find(q => q.c === c && q.job === job);
  if (o) { o.w += w; o.t = t; o.how = how; o.whole = whole; } else L.push({ c, job, w, t, how, whole });
}
function shellHow(w: World, q: Shell): { job: Job; how: string } {
  const st = w.strikes.find(k => k.id === q.strike), u = st && st.unit >= 0 ? w.units.get(st.unit) : undefined;
  if (u) return u.def.cls === 'air' ? { job: 'air', how: `hit them with ${a(w.unitName(u))}` } : { job: 'artillery', how: `shelled them with ${a(w.unitName(u))}` };
  if (q.kind === 'bomb') return { job: 'air', how: 'called in an air strike' };
  return { job: 'artillery', how: st?.kind === 'rockets' ? 'called in rocket artillery' : 'called in artillery' };
}
/** the unit an award was given for: awards carry its exact position */
const at = (w: World, team: number, x: number, z: number, ok: (u: Unit) => boolean) => { let b: Unit | undefined, d = 4; for (const u of w.list) if (u.team === team && u.state !== 'dead' && ok(u)) { const q = dist(u.x, u.z, x, z); if (q < d) { d = q; b = u; } } return b; };

function died(w: World, s: St, v: Unit) {
  const L = s.hits.get(v.id), sp = s.spot.get(v.id); s.hits.delete(v.id); s.spot.delete(v.id);
  if (s.down.has(v.id)) { if (v.state === 'dead') s.down.delete(v.id); return; } if (v.state === 'disabled') s.down.add(v.id);
  if (!L || v.owner < 0 || v.def.fort) return;
  const team = 1 - v.team; let sum = 0; for (const [c, d] of v.dmgBy) if (w.cmds[c]?.team === team) sum += d; if (sum < v.def.hp * 0.4) return;
  const r = s.res.length, put = (c: number, job: Job, t: number, wt: number, how: string) => s.led.push({ t, team, c, job, x: v.x, z: v.z, w: wt, how, r });
  s.res.push({ t: w.time, team, x: v.x, z: v.z, v: v.def.cost, lost: w.unitName(v), point: '' });
  for (const h of L) { let own = 0; for (const o of L) if (o.c === h.c) own += o.w; const share = ((v.dmgBy.get(h.c) ?? 0) / sum) * (h.w / own); if (share >= 0.12) put(h.c, h.job, h.t, share * v.def.cost, h.whole ? h.how : `${h.job === 'air' ? 'hit them' : h.job === 'airdefence' ? 'took on aircraft' : 'engaged them'} with ${a(h.how)}`); }
  const eye = w.zones.find(q => q.kind === 'drone' && q.team === team && q.owner >= 0 && dist(q.x, q.z, v.x, v.z) < q.r);
  const help = s.eyes.find(k => k.t === w.time && k.x === v.x && k.z === v.z && w.cmds[k.c].team === team);
  if (help) put(help.c, 'spotting', w.time, v.def.cost / 3, 'did the spotting'); else if (eye) put(eye.owner, 'spotting', w.time, v.def.cost / 4, 'had a drone overhead'); else if (sp) put(sp.c, 'spotting', sp.t, v.def.cost / 4, 'did the spotting');
}

function best(w: World, s: St, team: number): Action | null {
  const mates = w.cmds.filter(c => c.team === team).length, need = Math.min(3, mates); if (need < 2) return null; let top: Action | null = null;
  s.res.forEach((end, i) => {
    if (end.team !== team) return; const from = end.t - WINDOW, inside = (q: { t: number; team: number; x: number; z: number }) => q.team === team && q.t >= from && q.t <= end.t && dist(q.x, q.z, end.x, end.z) < AREA;
    const ids = new Set<number>(); for (let k = i; k >= 0 && s.res[k].t >= from; k--) if (inside(s.res[k])) ids.add(k);
    const res = [...ids].sort((p, q) => p - q).map(k => s.res[k]), v = res.reduce((n, q) => n + q.v, 0), took = res.some(q => q.point); if (v < 500 && !took) return;
    // add up each commander's work per job, then name one commander per job, spreading the credit as widely as is true
    const sums: Entry[] = []; let t0 = end.t; for (const e of s.led) if (inside(e) && (e.r < 0 || ids.has(e.r))) { t0 = Math.min(t0, e.t); const o = sums.find(q => q.c === e.c && q.job === e.job); if (o) o.w += e.w; else sums.push({ ...e }); }
    const jobs = JOBS.map(j => sums.filter(e => e.job === j).sort((p, q) => q.w - p.w || p.c - q.c)).filter(L => L.length).sort((p, q) => p.length - q.length), used = new Set<number>(), picks: Entry[] = [];
    for (const L of jobs) { const e = L.find(q => !used.has(q.c)) ?? L[0]; used.add(e.c); picks.push(e); }
    if (jobs.length < 3 || used.size < need) return;
    const score = jobs.length * 10 + used.size * 7 + Math.min(9, v / 250) + (took ? 4 : 0);
    if (!top || score > top.score) top = { t0: Math.min(t0, res[0].t), t1: end.t, res, picks: picks.sort((p, q) => JOBS.indexOf(p.job) - JOBS.indexOf(q.job)), jobs: jobs.length, cmds: used.size, score };
  });
  return top;
}
const and = (L: string[]) => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}`);
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
function tell(w: World, A: Action, me: number): string[] {
  const end = A.res[A.res.length - 1], the = (n: string) => 'the ' + n.replace(/^the /i, ''); let place = '', d = 1e9;
  for (const p of w.points) for (const c of p.circles) { const q = dist(c.x, c.z, end.x, end.z); if (q < d) { d = q; place = `${q < c.r + 12 ? 'at' : q < 130 ? 'near' : 'out from'} ${the(brief(p.name))}`; } }
  const who: number[] = []; for (const e of A.picks) if (!who.includes(e.c)) who.push(e.c);
  const did = who.map(c => `${c === me ? 'you' : w.cmds[c].name} ${and(A.picks.filter(e => e.c === c).map(e => e.how))}`), time = `${Math.floor(A.t0 / 60)}:${String(Math.floor(A.t0 % 60)).padStart(2, '0')}`;
  const lost = A.res.filter(r => r.lost).sort((p, q) => q.v - p.v), n = lost.length - 1, took = [...new Set(A.res.filter(r => r.point).map(r => the(r.point)))], sec = Math.max(1, Math.ceil(A.t1 - A.t0));
  const got = [lost.length ? `knocked out ${a(lost[0].lost)}${n > 0 ? ` and ${NUM[n] ?? n} other unit${n > 1 ? 's' : ''}` : ''}` : '', took.length ? `took ${and(took)}` : ''].filter(Boolean).join(', then ').replace(', then', lost.length && A.res[A.res.length - 1].point ? ', then' : ' and');
  const list = did.length > 2 ? `${did.slice(0, -1).join('; ')}; and ${did[did.length - 1]}` : did.join(', and '); return [`At ${time}, ${took.some(k => place.endsWith(k)) ? '' : place + ', '}our side ${got}, all inside ${sec} second${sec > 1 ? 's' : ''}.`, `${list[0].toUpperCase()}${list.slice(1)}.`];
}

export const ext: Ext<St> = {
  id: 'combined', name: 'Best combined action', blurb: 'The debrief names the minute your side worked together best.',
  state: () => ({ hits: new Map(), spot: new Map(), eyes: [], shells: [], due: [], down: new Set(), res: [], led: [] }),
  sim: {
    // the blast event does not say whose shell it was, so remember shells just before they land
    tick(w, s) { if (s.shells.length) s.shells = s.shells.filter(q => q.t > w.time - 0.3); for (const q of w.shells) if (q.t - w.time < 0.12 && q.kind !== 'smoke' && q.kind !== 'illum' && q.kind !== 'nuke' && q.owner >= 0 && !s.shells.includes(q)) s.shells.push(q); },
    second(w, s) {
      s.due = s.due.filter(d => { const u = w.units.get(d.u); if (!u || u.state === 'dead' || w.time - d.e.t > WINDOW) return false; if (u.firedT <= d.e.t) return true; s.led.push(d.e); return false; });
      if (w.tick % 600 === 0) { for (const k of [...s.hits.keys()]) if (!w.units.has(k)) s.hits.delete(k); for (const k of [...s.spot.keys()]) if (!w.units.has(k)) s.spot.delete(k); }
    },
    on(w, e, s) {
      if (e.t === 'shot') {
        if (!e.hit) return; const u = w.units.get(e.u), v = w.units.get(e.tgt); if (!u || !v || u.team === v.team) return; const job = jobOf(u), g = u.def.weapons[e.w]; if (job && g) hit(s, v, u.owner, job, g.dmg * g.vs[v.def.cls], w.time, w.unitName(u), false);
      } else if (e.t === 'boom') {
        const q = s.shells.find(k => k.x === e.x && k.z === e.z); if (!q) return; const h = shellHow(w, q);
        for (const v of w.list) if (v.team !== q.team && v.hitT === w.time && v.dmgBy.has(q.owner) && dist(v.x, v.z, q.x, q.z) < q.r + v.def.radius + 2) hit(s, v, q.owner, h.job, q.dmg * 0.5, w.time, h.how, true);
      } else if (e.t === 'died') { const v = w.units.get(e.u); if (v) died(w, s, v); }
      else if (e.t === 'recovered') { s.down.delete(e.u); s.hits.delete(e.u); }
      else if (e.t === 'cap') {
        const p = w.points[e.p], c0 = p.circles[0]; if (e.team < 0) return; const r = s.res.length; s.res.push({ t: w.time, team: e.team, x: c0.x, z: c0.z, v: 0, lost: '', point: p.name });
        const on = w.list.filter(u => u.team === e.team && (u.state === 'active' || u.state === 'garrison') && p.circles.some(c => dist(u.x, u.z, c.x, c.z) < c.r));
        for (const u of on) { const job = jobOf(u); if (job === 'infantry' || job === 'armour') s.led.push({ t: w.time, team: u.team, c: u.owner, job, x: c0.x, z: c0.z, w: u.def.cost / 3, how: `held the ground with ${a(w.unitName(u))}`, r }); }
        s.due = s.due.filter(d => { if (!on.some(u => u.id === d.u)) return true; s.led.push(d.e); return false; });
      } else if (e.t === 'points') {
        const q = w.cmds[e.c]; if (!q) return; const help = (job: Job, how: string): Entry => ({ t: w.time, team: q.team, c: e.c, job, x: e.x, z: e.z, w: e.n, how, r: -1 });
        if (e.why === 'Spotted') { const v = at(w, 1 - q.team, e.x, e.z, u => (u as any).spotAward === w.time); if (v) s.spot.set(v.id, { c: e.c, t: w.time }); }
        else if (e.why === 'Spotting assist') { s.eyes = s.eyes.filter(k => k.t === w.time); s.eyes.push({ c: e.c, x: e.x, z: e.z, t: w.time }); }
        else if (e.why === 'Vehicle recovered') { const u = at(w, q.team, e.x, e.z, k => k.def.cls !== 'inf'); if (u) s.led.push(help('repair', `got ${a(w.unitName(u))} going again`)); }
        else if (e.why === 'Repairs' || e.why === 'Resupply') { const u = at(w, q.team, e.x, e.z, k => k.hitT > w.time - WINDOW && k.owner >= 0); if (u) s.due.push({ u: u.id, e: help('repair', `repaired ${a(w.unitName(u))}`) }); }
        else if (e.why === 'Transport') { const u = at(w, q.team, e.x, e.z, k => k.def.cls === 'inf'); if (u) s.due.push({ u: u.id, e: help('transport', `carried in ${a(w.unitName(u))}`) }); }
      }
    },
  },
  debrief(w, team, me, s) { const A = best(w, s, team); return A ? [{ title: 'Best combined action', lines: tell(w, A, me), place: 'side' }] : []; },
  probe(w, s) {
    const n = (j: Job) => s.led.filter(e => e.job === j).length, A = best(w, s, 0), B = best(w, s, 1);
    return { results: s.res.length, ...Object.fromEntries(JOBS.map(j => [j, n(j)])), ourJobs: A?.jobs ?? 0, ourCommanders: A?.cmds ?? 0, theirJobs: B?.jobs ?? 0, theirCommanders: B?.cmds ?? 0 };
  },
};
