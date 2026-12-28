# Round 20: fewer shots, heavier shots

The request: "i think overall evertyhing needs t o fire a bit less but be more powerful when itdoes". It replaces the rule from round 5 that existing weapons keep their rate of fire.

- **`WEIGHT` and `weighty` in `src/sim/units.ts`** act on every direct weapon, both sides, top-level fittings included. Guns that chatter (machine guns, autocannon, beams, rifles) wait 60% longer between bursts. Guns that thump (tank guns, missiles, sniper and militia rifles) wait 25% longer. Each shot carries all the damage it lost that way and 10% more.
- A tank gun: 13 s instead of 10.4 s, 1,439 damage instead of 1,046. An autocannon: a burst each 1.9 s instead of 1.2 s, 185 instead of 105.
- **Howitzer barrage**: five rounds of 370 instead of seven of 240, slightly tighter, and a reload a fifth longer.
- **Gunship salvo**: six missiles of 555 instead of eight of 380.
- Being hit rattles a crew or squad more, to match.
- Bigger muzzle flash, light, recoil and impact for tank guns and railguns; missiles now burst like shells; deeper, louder guns.
- The drone swarm, health and prices are unchanged.

## The Pact's supports
From a review of the list. "pact emp should be sub-soil strike and do a less impactful push up, but a much larger creator and this should not be on the other faction."

- **Sub-soil strike** (`subsoil`) is the Pact's last weapon in place of the pulse, 180 from the team fund. Seven rods go in quietly, three seconds later the ground swells 4.5 m (the old buster threw it 17 m) and drops. The crater is 104 m across and 9 m deep. Everything within 78 m is hit. The pulse stays in the files for the story.
- **Bunker buster**: no longer Australia's. The two sides now share three supports: drone, smoke, sea strike.
- **Deep rod** (18) and **Rail storm** are tungsten rods (`src/parts/x-rods.ts`): a white line down the sky, a small hard flash, a tall narrow plume that hangs, a deep hole that glows. No fireball. The storm is sixteen heavy rods, not forty-four slugs.
- **Orbital lance** leaves small grass fires where it has been.
- **Drop pods**: two pods, each a squad of heavy infantry (the armoured hunters). Each lands harder than before.
- **Fire** everywhere: each flame is now several tongues with holes and torn tips, bright at the root and red at the top, over a low bed of fire, with more embers and a glow on the ground.

## Balance
91 computer matches with only the weapons changed: Australia 52, Pact 39, median 14.8 minutes. 91 more with the new Pact supports: Australia 45, Pact 46, median 14.9 minutes.
