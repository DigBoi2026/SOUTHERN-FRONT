import '../src/exts'; // Fingerprints of a few AI battles. Run before and after an engine change that should not alter play.
import { play, specs } from './run'; import { rules } from './rules';
for (const [m, s] of [['harvest', 99], ['lastlight', 7], ['monsoon', 21], ['outereast', 4]] as const) { const t = performance.now(); const w = play(m, s, { ...rules, ext: [] } as any, specs(4, 2, 2)); console.log(m, s, w.hash(), w.time.toFixed(0) + ' s', ((performance.now() - t) / w.tick).toFixed(4) + ' ms/tick'); }
