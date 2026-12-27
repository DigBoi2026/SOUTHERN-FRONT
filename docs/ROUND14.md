# Round 14: fewer, heavier, better

- **Line-up** cut to 14 for Australia and 13 for the Pact. Shelved units and supports still work in missions (`shelved` in `src/sim/units.ts`).
  - Both: tank, carrier, ute or robot; anti-tank, anti-air, sniper, one dog; heavy gunship, light gunship, recon aircraft; air defence, recovery.
  - Australia only: Chocos, drone truck (one launch of 96, then the truck leaves). Pact only: Aegis Projector (a dome that soaks up fire from outside).
- **Supports** (`src/sim/strikes.ts`, drawn in `src/parts/x-strikes.ts`): low pass, flying bomb, bushfire napalm, bunker buster, fuel-air bomb, sea strike. The Pact's last weapon is a blackout pulse; Australia keeps the nuke.
- **Top-right strip** folds with Tab, and folds itself after 20 s unless you opened it.
- **Models**: gunners in every turret, turning track links, parts that break off and stay (`running.ts`, `rolling.ts`, `scrap.ts`); infantry drill (`infantry.ts`, `drill.ts`); aircraft (`airframe.ts`, `flight.ts`).
- **Sight**: everyone sees a fifth further (`EYES`). Weapons reach no further.

## Votes (five agents, majority)

| Question | Result |
|---|---|
| Drawing a route | bend a right-drag, 3 to 2 over holding Alt |
| Aimed shots | two order chips, 5 to 0 |
| Cost of an aimed shot | half damage, certain effect, 5 to 0 |
| Heavier hits | crew rattled, no added damage, 3 to 2 over a half-and-half mix |
| Aircraft | 25% more damage, 25% less health, 4 to 1 |
| Support strip | open, then folds itself, 3 to 2 against always open or always folded |

## Built from the votes

- **Routes** (`src/ui/route.ts`): bend a right-drag and the group drives along it, up to 8 points, facing the way it ends.
- **Aimed shots** (`src/sim/aimed.ts`, `x-aimed.ts`): L for tracks, O for the gun. Three tank rounds stop a tank for 14 s or silence it for 12 s, then that part is spared for 15 s.
- **Heavier hits** (`x-impact.ts`): a big round or a near bomb rattles the crew for 1.5 s, 35% slower and 30% less accurate. It starts again with each hit and never adds up. Tank rounds and missiles leave holes in walls. Wrecks and torn plate stay all battle.
- Recruit and Regular never stack strikes on one spot.

## Balance

64 computer matches on fresh seeds with the final figures: Australia 31, Pact 33, median 14.6 to 16.7 minutes by batch. The drone truck destroys the most for its price of any unit (about 1.5 points a point spent). To get there:
- Drones hit harder, see 74 m, and up to 26 go for a tank and 16 for a carrier. The truck costs 420.
- Cheaper Pact hover tank, carrier, scout robot and Aegis Projector, and a stronger dome.
