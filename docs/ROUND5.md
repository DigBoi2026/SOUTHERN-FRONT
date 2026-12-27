# Round 5: a match that ends, and an older army

- **Control bar** (`src/sim/pace.ts`): the side with more points moves it. It speeds up over the match and runs back to the middle 2.1 times as fast. Full bar wins; at 25 minutes the leader wins.
- **Capture**: every circle of a point at the same time, with no enemy inside. Then the troops may leave.
- **Digging in**: each circle builds its own gun, anti-tank and anti-air position, only while troops stand there (25, 75, 140 s for one unit; more troops or engineers are faster). The troops who dug are paid for it. Lost positions must be dug again.
- **Ramp**: 1,400 points each, +800 at 4, 9 and 14 minutes. Missions keep their own points.
- **Vehicles**: `PUNCH` in `src/sim/units.ts`. Eight units each.
- **Cheap trucks** (`v-utes.ts`): `ute`, `utegun`, `uteaa`. The Pact's versions are robots with the same figures.
- **Rust**: `s-camo.ts`, team 0 only.
- **Infantry in and out**: right-click a squad with a carrier selected to pick it up; right-click a building with a loaded carrier to drop the squad inside; U gets anyone out of a carrier or a building; full carriers and buildings pass squads to the next one near by.
- **Frame time**: `View.tune` draws a little smaller when frames run slow, and goes back when it can. Not on Ultra.
- Measure with `scripts/pace.ts <first seed> <count>`.
