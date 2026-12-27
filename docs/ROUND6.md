# Round 6: slower, and vehicles that level up

- **Speed**: `PACE` in `src/sim/units.ts`. Vehicles and aircraft 18 to 20% slower, squads 8%, vehicles turn 10% slower. Rate of fire, damage and range are unchanged.
- **Control bar**: starts slower (`control` in `src/sim/pace.ts`), so the opening is not rushed.
- **Levels** (`src/sim/levels.ts`): three, earned by what a vehicle destroys, repairs, resupplies, spots or delivers, measured against its own price. Each adds 8% damage, takes 5% off what hits it and puts back a fifth of its health.
- **Top level**: fits a new weapon with its own target (`TOP`). `src/render/fitted.ts` builds it and sits it on the roof. Both sides.
- Measure with `scripts/levels.ts <first seed> <count>`.
