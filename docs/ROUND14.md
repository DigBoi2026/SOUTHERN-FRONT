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
