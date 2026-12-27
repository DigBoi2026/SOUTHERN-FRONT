# Round 4: build brief
SOUTHERN FRONT, an Australian near-future (2035) real-time tactics game. The owner played it and asked for: a map ten times larger; better wayfinding; finer vehicle control; hills and defilade as cover; better fog of war; fewer skirmish options; fewer, more impactful shots from all units; and since then: **focus on explosion fidelity, damage that stays on the map, and smoke and shadow**. Nine agents voted on how (`docs/VOTE.md`, "Round 4"). Those results are settled: build them, do not reopen them.

Read `docs/PLUGINS.md` for the plug-in format, determinism and tone rules (they all still hold; its 640 m world size and its ban on editing existing files do not, see below), then the code you need. The code is dense, one long line per method. Match it.

## What is already done (by the lead)
- Maps vary in size: `N` cells and `SIZE` metres (`src/sim/core.ts`) are live values, 160/640 on the old small maps, **512/2048 on the big ones**. Read them inside functions, never into module constants. `w.big` is true on a big map. The campaign stays on small maps: both sizes must work.
- Big maps: `src/parts/bigeast.ts`, `bigwheat.ts`, `bigranges.ts` (placeholders now; three builders are replacing them), plus `proving` (`src/parts/proving.ts`), a plain test ground that will not change. **Use `proving` for your tests.** Five points, `map.owners` gives each side its home point, `map.places` holds place names `{name,x,z,k}`. Roads are 1.6x faster for vehicles.
- Weapons fire half as often and hit 2.6x as hard; strikes are a third as frequent, 1.5x as heavy, 3 s more warning (`units.ts`). Ended strikes send `{t:'result', kind, name, c, team, hit, kills, bld, own, x, z}`.
- Cover from ground: `w.hullDown(a,t)` (only t's top shows from a; accuracy halved, 0.65 for infantry), `u.shelter` 0/1/2 (nothing / hull-down / out of sight, against the nearest known enemy or the enemy base), `w.shelterFrom(x,z,dx,dz,inf)`, `w.rose(x,z,inf)` (16 directions from +z turning toward +x), `w.threatDir(team,x,z)`.
- Sight is cast ray by ray and blocked by hills, buildings and thick trees. `w.sightStamps(team)` (cell in sight while `w.tick - stamp <= 26`), `w.explored[team]` (ever seen), `w.visibleCell`, `u.ghost` (last known place `{x,z,t}`), `w.heard[team]` (rough places of unseen engines, rotors, guns).
- Orders: `Order.face`, `.rev` (reverse there), `.road` (keep to roads in column), `.pace`. Commands `{k:'posture', ids, holdFire?, post?}`, `{k:'mount', ids}`. Unit fields `holdFire`, `post`, `stillT`.
- `w.dropRisk(team,x,z)`: known enemies that could shoot at something landing there.
- Drawing features get `v.cursor`, `v.mode`, `v.sel`; HUD features get `h.cursor`, `h.mode`, `h.mapOpen`, `h.jump`. `src/ui/bigmap.ts` is a wired stub (M key, Escape, pointer).

## Keys (fixed, everyone uses these)
M map. Backquote: next point. Backspace: base. Space: last alert. Z held + right-click: reverse there. K held + right-click: road march. Y hold fire on/off. N hold position on/off. J mount up. F, R, C: abilities. Existing keys stay as they are.
Right-drag: end spot and facing, with an arrow shown while dragging.

## Rules for this round
1. You own the files named in your task and any new `x-<slug>.ts` you create. Others are editing at the same time. If you truly need a line in someone else's file, make one small exact Edit there (never rewrite, reformat or move code) and report it. Never run a formatter. Never touch `src/sim/world.ts`, `units.ts`, `nav.ts` or `core.ts` except to fix a clear bug with one small Edit, and report it.
2. Never delete or revert another builder's work. Type errors in files that are not yours: ignore them, wait and re-run.
3. No git, no new packages, no network, no dev server, no browser. Scratch files only in `out/<your slug>/`. Quote paths: they contain spaces.
4. Commands: `npx tsc --noEmit 2>&1 | grep <file>`; `node_modules/.bin/vite-node scripts/check-ext.ts <slug> --map proving`; `scripts/check-map.ts <id>` (writes `out/<id>/map.png`, look at it with Read); `scripts/check-model.ts`; `scripts/balance.ts <maps> <matches>`; `scripts/_perf.ts <map> <ticks>` (ms per tick). The machine is shared by nine builders: at most two processes at once, each about a minute at most. Ignore "trust settings" noise.
5. Frame budget on a 2 km battle: 16 ms total, about 8 ms used now. The sim: 1.2 ms a tick now, keep it under 2.
6. Player text: plain Australian English, short, restrained, no exclamation marks, no jokes about deaths. The enemy is the Meridian Pact. Nothing sci-fi. Never show people or animals wounded or maimed.
7. Finish with a short plain report: what works, how you checked it, what you could not check, edits in others' files, what the lead must wire up. Do not claim to have seen anything on screen: you cannot.

## Validation pass, 26 December (one map: The Outer East)
- Camera: 55 degree lens, starts 165 m out at about 39 degrees of tilt, zooms out to 520 m. Small maps start at 120 m, limit 340 m. One place to tune it: `lens` in `src/game.ts`.
- Emergency repairs cost 16, cooldown 75 s, and AI commanders keep them for a group worth 1400 or more. They were calling about 110 supports in 12 minutes; now about 32.
- Nuclear strike costs 180 from the team fund. AI commanders give to it only from spare points, or when well behind.
- Score: holding a point with infantry pays 24 or 16 every 10 s (was 46 or 25), a vehicle 9 (was 6); a kill pays its cost / 17 (was / 24).
- Squads stay aboard when their carrier is ordered with them, and a carrier waits up to 15 s for a squad already walking over.
- `tests/extmaps1-3` split the long every-map test so the parts run side by side.
