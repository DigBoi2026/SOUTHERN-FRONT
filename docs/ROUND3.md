# Round 3: first playthrough of The Outer East (ends 10:12 local time)
Working folder is shared. Each builder edits ONLY the files listed as theirs. Not a git repo: never delete or move other files. A backup exists.
Stop editing by 10:05 and report. The code is dense TypeScript with very long lines: make exact, small replacements (python with an assert that the old text occurs once), never reformat.

Rules
- `src/sim` must stay deterministic: only the World's own Rng, never Math.random/Date, never depend on camera, HUD or graphics. Replays re-run the battle from recorded orders.
- Both sides get the same rules, except deliberate easing on Recruit/Regular difficulty through commander skill.
- Tone: restrained, plain Australian English, subtitles short. No jokes, no sci-fi. Small unit counts, no base building.
- HUD text 12 px minimum; must fit 1024x768 and 1440x900.
- Check with `npx tsc --noEmit` and only the test file you need: `npx vitest run tests/sim.test.ts` (or kit / ext). Machine is shared by 5 builders: one heavy process at a time each, each under about a minute. Others may be mid-edit, so a type error in a file that is not yours is not your problem; wait a moment and retry.
- Do not run `npm run build`, start or stop servers, or use the browser pane: the lead combines and checks on screen.
Shared contract: event `died` has an optional `cause?: string`, short player-facing words such as 'artillery', 'air strike', 'tank fire', 'missile', 'small arms', 'mine', 'nuclear strike', 'friendly fire'. The sim builder fills it; the HUD builder shows it if present.
