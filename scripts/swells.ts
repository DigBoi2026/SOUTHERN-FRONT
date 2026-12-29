// When the theme song would come in, over full matches between computers, heard from each side. usage: swells.ts <first seed> <count>
import '../src/exts'; import { play, specs } from './run'; import { rules } from './rules'; import { Swell } from '../src/audio/swell'; import { isFinal } from '../src/sim/units';
for (let s = +process.argv[2]; s < +process.argv[2] + +process.argv[3]; s++) {
  const T = [new Swell(), new Swell()], out: string[][] = [[], []]; let quiet = -1; const busy = [-1, -1];
  const w = play('bigeast', s * 7717 + 7, rules, specs(4, 1, 1), q => {
    for (const e of q.events) { if (e.t === 'cap') T.forEach(x => x.cap(q.time, e.p, e.team)); if (e.t === 'strike') { const k = q.strikes.find(x => x.id === e.s); if (k?.kind === 'brigade') T[k.team].moment(q.time, 'charge'); if (k && isFinal(k.kind)) quiet = q.time + 40; } }
    if (q.tick % 10 || q.over) return; const f = q.list.filter(u => q.time - u.firedT < 5);
    T.forEach((x, t) => { const k = x.step({ time: q.time, left: q.rules.minutes * 60 - q.time, hot: f.length, ours: f.filter(u => u.team === t).length, dom: q.dom, free: q.time > quiet && q.time > busy[t], close: 0 }); if (k) { busy[t] = q.time + (k === 'full' ? 48 : 36); out[t].push(`${(q.time / 60).toFixed(1)} ${x.why}`); } });
  });
  console.log(s, 'min', (w.time / 60).toFixed(1), 'win', w.winner, '| A:', out[0].join(', '), '| P:', out[1].join(', '));
}
