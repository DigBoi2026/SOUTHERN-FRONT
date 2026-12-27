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
