# Round 13: the weak spots

- **Bomb dingos** went off 10 m short, at under half strength. They now run right up to the target (`touch`, `FUSE` in `src/sim/world.ts`). The computer picks targets one charge can finish, not tanks. Worth 1.17 of their price in 60 matches. (The old 0.00 was partly a counting fault: a dog dies in its own blast, and the dead got no credit.)
- **Both dogs** are not slowed by incoming fire, and are harder to hit at full stretch.
- **Fenrir hound**: its laser bites light vehicles properly. Still poor against armour. Worth 0.94 of its price.
- **Open fights**: hover tank 84% of an Abrams' health (was 75), Vargr 80 (75), Kestrel 75 (70), Harrier 85 (80), and dearer to match. Not closed: Australia still comes out ahead in 64% of staged fights, counted in points lost. At lower Pact prices that fell to 52%, but the Pact then won 20 of 32 full matches, so the matches decided it.
- **Swarm truck**: the computer closes on groups and launches from about 95 m, or as soon as it is shot at. More health (480 to 620 before the global boost). 0.28 to 0.69 of its price.
- **Shrike** costs 6 command points because it is armed (`pact.cost`, `supportCost`). The recon drone stays at 3 and unarmed.
- **60 full matches**: Australia 30, Pact 30, median 17 min.
- Measure: `scripts/dogs.ts`, `charge.ts`, `truck.ts`, `support.ts`.
- **Warthog run** hits 12% harder, so it takes as much off the tougher hover tank as it did before.
