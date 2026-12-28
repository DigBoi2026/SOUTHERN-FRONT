// What a barrage sounds like from underneath: every heavy round is heard coming, tearing down out of the sky for the last second and a bit before it lands.
// Sound only. A round is heard when it is already falling, too late to be a warning worth much, and by whichever side has the camera there.
import type { Ext } from '../sim/ext';

export const ext: Ext = {
  id: 'howitzer', name: 'Incoming', blurb: 'Every heavy round is heard tearing down before it lands.',
  probe: () => ({}),
  sound: {
    frame(a, w) {
      const heard = (a.mem.heard ??= new WeakSet<object>()) as WeakSet<object>;
      for (const s of w.shells) {
        const left = s.t - w.time; if (left > 1.35 || left < 0.3 || heard.has(s)) continue; heard.add(s);
        if ((s.kind !== 'he' && s.kind !== 'bomb') || a.far(s.x, s.z) > 260) continue;
        const v = 0.9 + Math.random() * 0.25; a.play(s.kind === 'bomb' ? 'bomb_whistle' : 'shell_whistle', 0.5, { x: s.x, y: w.ground(s.x, s.z) + 25, z: s.z, ref: 60, gap: 0.16, rate: Math.max(v, 1.42 / (left + 0.05)) });
      }
    },
  },
};
