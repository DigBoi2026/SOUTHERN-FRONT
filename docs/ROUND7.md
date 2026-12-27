# Round 7: fewer units, losses that hurt, two different sides

- **Units**: five per commander (`MAX_UNITS`), slower income (`INCOME`, `RAMP.step`). Missions keep eight places and full refunds (`World.limit`, `World.refund`), because they were built around them.
- **Losses**: 35% of the price comes back over 90 s, and the enemy gains ground on the control bar, more for a veteran (`TOLL`, `TOLL_RANK`). Recovering the wreck undoes both. Levels die with the vehicle.
- **Levels**: 20% damage and 10% armour each, with side armour, slat cage and top weapon to show for it.
- **The two sides** (`src/sim/sides.ts`): the Pact's dear vehicles trade about 30%: hover tanks are faster and their railguns reach further, with 30% less health and a lower price. Railguns and lasers are looks on the same figures. Pact squads are two soldiers in powered armour with a full squad's health and damage. Australia gets two gun utes for the price and place of one.
- **Bullets**: one shot of the rules is drawn as a burst of 5 to 8 rounds. Rate of fire and damage are unchanged. Tracers are travelling streaks (`Beams.fly`). Small arms spark and ricochet off armour.
- **Fire support**: heavy artillery is 10 heavy shells over about 19 s. HIMARS covers a 60 m radius.
- **Night Desk** mission: substation hold cut from 360 to 270 s, 700 extra points at 3:10, lighter middle waves.
- Measure with `scripts/now.ts <first seed> <count>`.
