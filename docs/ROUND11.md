# Round 11: rail guns, gatling lasers, beams and plasma

Asked for: fewer lasers on ground vehicles, more rail guns, a charge-up for the tanks, gatling laser turrets with beams of their own, and aircraft that use one continuous beam or realistic plasma.

| Weapon | Who | Look | Sound |
|---|---|---|---|
| Charged railgun | Pact tanks, gun robot | light climbs the rails for 1.1 s, then a thick blue-white shot with a spiral left in the air | `rail_charge`, `rail_tank` |
| Rail repeater | carriers | four quick blue-white slugs | `rail_burst` |
| Needle railgun | light vehicles | thin blue darts | `rail_needle` |
| Rail lance, sky railgun | anti-armour, anti-air | one long line; twin lines for the sky | `railgun` |
| Gatling laser | tank roofs, Drover, flak robot, some top levels | red strands off six turning barrels | `gatling` |
| Cutting beam, sky beam | gunship, transport | one green-white beam that stays on the target and burns it | `beam_hold` |
| Plasma gun, plasma caster | Harrier, Hunter-Killer, gunship, drone | bolts of burning gas that cool to smoke | `plasma`, `plasma_big`, `plasma_hit` |

- Squads, hounds and dug-in guns keep the violet lasers. Australia is unchanged.
- The charge overlaps the reload, so tanks fire as often as before; only the first shot of a fight waits. A target lost for more than 1.5 s drops the charge.
- Damage, range and rate of fire are unchanged.
- Rules: `src/sim/sides.ts` (`energy`), `world.ts` (`charge` event). Drawing: `src/render/pactfire.ts`, `fitted.ts`. Tests: `tests/round11.test.ts`.
