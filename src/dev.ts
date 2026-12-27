// Test page: starts a battle at once. ?map=harvest&t=60&q=high&team=0
import '@fontsource/saira-condensed/400.css'; import '@fontsource/saira-condensed/600.css'; import '@fontsource/saira-condensed/700.css'; import '@fontsource/ibm-plex-mono/400.css'; import './ui/hud.css';
import { Game, rulesFromVote } from './game';
const q = new URLSearchParams(location.search), n = (k: string, d: number) => +(q.get(k) ?? d);
const g = new Game({ quality: (q.get('q') ?? 'high') as 'high', master: 0, music: 0, sfx: 0, voice: 0, edgeScroll: false, invertY: false, camSpeed: 1, subtitles: true, shake: 1, colourblind: false }); (window as unknown as { game: Game }).game = g;
const spec = n('team', -1) < 0; g.begin({ map: q.get('map') ?? 'outereast', seed: n('seed', 7), specs: g.specs({ me: spec ? null : 'infantry', team: 4, foes: 4, diff: 2 }), rules: { ...rulesFromVote(), sandbox: q.has('sandbox') }, mission: null, log: [], end: 0, me: spec ? -1 : 0, team: spec ? -1 : 0 });
const w = g.w!; for (let i = 0; i < n('t', 60) * 20; i++) w.step(); w.events.length = 0; Object.assign(window, { w });
(window as unknown as { cam: unknown }).cam = (x: number, z: number, d: number, yaw = 0, po = 0) => { Object.assign(g.rig, { x, z, tx: x, tz: z, dist: d, td: d, yaw, ty: yaw, po, tpo: po }); };
let t0 = performance.now(); const L = (t: number) => { const dt = Math.min(0.1, (t - t0) / 1000); t0 = t; g.tick(dt); requestAnimationFrame(L); }; requestAnimationFrame(L);
