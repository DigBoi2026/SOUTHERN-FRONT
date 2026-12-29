# Southern Front: notes for a coding session

Read `docs/BRIEF.md` for intent, `docs/PLUGINS.md` before adding a feature, and the newest `docs/ROUND*.md` for the current state.

## Rules
- `src/sim` never imports from `render`, `ui` or `audio`, and never uses `Math.random` or the clock: the same seed must give the same battle.
- New features go in `src/parts/x-<name>.ts` as an `ext`. After adding a file there, `touch src/parts.ts`.
- Unit figures in `src/sim/units.ts` are multiplied afterwards (`TOUGH`, `PUNCH`, `FEARSOME`, `EYES`). Hostile supports without `set: true` also get their cost and wait scaled.
- `docs/ROUND*.md` records design decisions. Do not undo one without asking.
- The campaign and the iPad version are on hold: keep them compiling, do not extend them.
- No new sound effects through ElevenLabs without asking. Sounds are made in code.

## Checks before calling something done
- `npm run check`, then `npm test`.
- A part: `npx vite-node scripts/check-ext.ts <file>`; a model: `scripts/check-model.ts <file>`.
- A rule or price change: at least 16 computer matches, 60 before a release.
- Look at it in the game through `dev.html`.

## Every new version comes with a clip
The player wants a short preview of what is new with each release. Short and low quality is fine: 480p, 3 to 6 seconds for each new thing, about 35 seconds in all, captioned, with the game's own sound.
1. Write `src/clip/round<NN>.ts`, one scene for each new element (copy the newest one). Never show civilians or animals being hurt.
2. With the dev server running, open `clip.html?round=<NN>` (`&only=2,3` records just those scenes) and wait until `window.clip.at` is `done`. `window.clip.error` says what went wrong.
3. `sh scripts/clip.sh <NN>`, look at stills from it, then send it with the new version and open its folder in Finder. The clip stays out of git.
