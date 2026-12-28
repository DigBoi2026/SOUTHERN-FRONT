# Round 19: artillery the World in Conflict way, and specials you click onto a unit

The request: "the f to impact should be just for artiller / research the artillery system from world in conflict and use that / all other misses and special effects are click to select and click to activate on the clicked unit".

## What World in Conflict does
From the [official manual](https://cdn.akamai.steamstatic.com/steam/apps/21760/manuals/manual_english.pdf) and player guides:
- Artillery is a vehicle in the Support role. Heavy guns reach furthest, hit hardest and cost a lot, and are helpless when anything gets to them.
- They fire at a place, not at a unit ("Attack Ground"), and their other rounds are smoke (heavy guns) and white phosphorus, or incendiary for the Soviets (medium guns). The phosphorus leaves a cloud that goes on hurting infantry.
- Strikes take time to arrive, so the skill is matching the impact to where the enemy will be.
- Firing gives the guns away: players find them by the smoke trails, so they keep moving. More than one a side is thought a waste.
- Every other unit has an offensive ability: pick it, then click the target unit.

Not found in any source that could be read: exact ranges, shell counts, reload and flight times. Ours are our own.

## What changed
- **The howitzer is back on sale**, Support role, both sides: AS9 Huntsman, and the Pact's Molot (faster on the move, aims and reloads sooner, a little less in each round, thinner). It undoes the round 14 shelving on the user's request.
- **F belongs to it.** F: barrage, seven heavy rounds. R: white phosphorus, or incendiary for the Pact. C: smoke. Press, click the ground, and a countdown to the first impact stands over the spot. All three share one reload.
- It cannot reach anything nearer than 90 m, has no smoke of its own to hide in, and can be seen for 7 s after firing.
- **Missiles and special shots have no key.** Press the button, then click the unit. The gunship salvo follows that unit, and goes to where it was last seen if it gets out of sight. Holding F to steer is gone. The Pact's orbital lance, a support, is still steered with the mouse.
- **The drone swarm** is sent at the unit clicked and hunts around it.
- R and C keep the abilities that move or protect (sprint, flares, smoke). Smoke and mines still go on the ground.
- Computer commanders buy one gun at most, use phosphorus on squads and the barrage on armour, and still keep to the round 11 rules: no foresight, nothing on the points early, no two strikes on one spot.
- Fixed: a strike that killed something could report "no hits seen" if the wreck was gone before the report came. The gun crew no longer speaks for a helicopter's salvo.

The story missions keep the full list of fire missions on Shift 1 to 6.

## Balance
First set, 91 computer matches with the guns on sale: Australia 48, Pact 42, one draw, median 15.2 minutes. Computer commanders got little from a howitzer (0.2 to 0.3 of its price) because they only fired at large targets. They now take smaller ones, still only what is standing still. `scripts/guns.ts` lists every mission they fire and what was under it.

Second set, 91 matches after that change: Australia 51, Pact 40, median 15.3 minutes. Over both sets 99 to 82, within chance of even. The gun now returns about 0.4 of its price in computer hands; it is worth more to a player, who can lead a target. All 222 tests pass.
