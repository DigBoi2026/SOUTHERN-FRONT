# Round 8: slow start, better targeting, weight, and the Warthog

- **Pace** (`src/sim/pace.ts`): income, fire support and the control bar start slow and climb steeply (`RAMP`, `heat`). Escalation opens at 4, 8 and 11.5 minutes (`TIER_TIME`).
- **Targeting**: units engage anything they or a friend can see (`World.clearShot`, `watch`), and idle units shift up to 30 m for a shot (`seek`). An attack order on something out of sight goes to where it was last seen.
- **Abilities**: arm it, click the target, and it fires. The mouse then goes back to selecting. An aimed round on a still target lands 97% of the time.
- **Positions** (`src/sim/formation.ts`): heavies in front, infantry behind, guns at the back. Idle units turn to face the threat.
- **Weight** (`CRUSH`): the heavy tank and recovery vehicle go through fences and small buildings and ram light vehicles. The Bushmaster and its Pact twin take fences. Medium vehicles find a way around.
- **Warthog gun run** (yours only) and **rocket salvo** (Pact only), `SupportDef.only`. The gun run is a 130 m line, six seconds after the call, and does nothing beside the line. Both cost 24.
- **Enemy AI and strikes** (`ai.ts`, `danger`): one roll for each strike, 6% to 22% by skill, to notice it before it lands. Otherwise nobody moves until rounds are landing, and then only some do.
- **Night Desk**: 150 s more on the clock, and extra points and a relief group after the blast.
- Measure with `scripts/now.ts <first seed> <count>` and `scripts/campaign.ts <runs> <skill> [mission]`.

## Recorded voices
- Rusty (`xdiwAy0qLEm1dbmYpthk`) speaks the whole Australian radio, 119 lines. Celestine (`XNYSrtboH10kulPETnVC`) is Pact Command, 29 lines, heard as intercepted calls in skirmishes only.
- Scripts and recordings: `voices/lines.py`, `voices/src`. `voices/cut.py` then `voices/build.py` rewrites `src/audio/voice/` and `src/audio/voice.ts`.
- The computer voice is now used only for named characters in the campaign.
- Grid squares and unnamed points appear in the subtitle, as recordings cannot say them.
