# Round 23: ten play notes

Each line says what changed and which older decision it replaces.

## Map (The Outer East)
- **All four points start neutral.** The Brewery is nearer Australia, the chip shop nearer the Pact, the Footy Field and Main Street are even.
- **Landing zones start 120 m behind the nearest point** (`LAND_BACK`, `World.dropZone`) and run back to the map edge. No point is inside one. Replaces round 22, where the home point stood in the zone.
- **Town centre**: a two-lane roundabout with the Big Snag on it, four main arms, two new lanes through the capture circles, street lights, and tall buildings to defend: Ben-Dingo Bank, Common Welf Bank, offices, flats (`bigeast.ts`, `b-banks.ts`). Both banks have rooftop lookouts.
- **The gym** belongs to the Tigersnakes, in the grandstand's colours. The two are still the only buildings to garrison at the Footy Field.

## Facing and armour
- **Every vehicle and aircraft has front, side and rear armour** (`armour` in `units.ts`, `faceOf` in `world.ts`): strong nose, weaker sides, weak back. A main battle tank takes 50 / 105 / 185%.
- **Right-drag faces the way you drag**, always, with a preview. Replaces dragging back to spread and forward to close up: that is now Alt with the same drag.
- Rings show the sides: green front, amber sides, broken red rear. They appear round your own when up to three vehicles are selected, round whatever is under the mouse, and round the outlines while dragging. The attack tip says which side you would hit.
- Stopped vehicles turn to whatever can hurt them most, not to the nearest enemy. Nose to an enemy vehicle and sent somewhere close behind (under 90 m), they back up. Units prefer targets that show a side or back. Both sides alike. A facing the player draws is kept.

## Stagger instead of stun
- Nothing in a skirmish is stunned (`src/sim/stagger.ts`). A big hit or a near miss staggers for one or two seconds: squads scatter and dive, trucks stall or blow a tyre, tanks lurch, hover craft slew, aircraft wobble. They keep firing, slower and less straight.
- A pinned unit loses 36% of its rate of fire, was 50%. A knocked-out track or lift stops a vehicle for 14 s, was 25 s.

## The Pact
- **Kestrel**: one heavy laser held on the target, needing a clear line; the pods are now only for the rocket salvo special. Replaces the missile volleys.
- **Talon Interceptor** (was Harrier): a jet VTOL too. Only the Hunter-Killer drone still flies on fans among aircraft for sale.
- **Volk and Kolos ride on jets** (`jetgear.ts`, `x-jethover.ts`); every other hover vehicle shows its fans.

## Ground after a sub-soil strike
- One smooth bowl (`src/sim/pit.ts`). Buildings on ground that dropped are destroyed and leave low rubble on the new surface; props, trees, wrecks and wires go down with it. The Cessna uses it too.

## Sound
- Everything that slides or alternates in pitch is gone from music, ambience and effects, including the town siren, distant ambulance, car horns, magpie song and the wavering lead in the music. Decided from measurements: nobody has listened to it yet.

## Fixed on the way
- A vehicle in reverse turned solid red: the shader read its track roll, below nought, as blood on a soldier. The roll now wraps at 165 m (`view.ts`).

## Notes panel
- "Save the previous file again (no new notes)" only shows when nothing new is waiting.

## Numbers and balance (`NUMBERS` in `pace.ts`)
- Australia: 7 places to the Pact's 5 (was 6), vehicles and aircraft 11% cheaper, squads 8%, hulls 0.88. It keeps 26% more units alive than the Pact at any time (units that were lost, 10.1 to 8.0).
- With only that, Australia won 44 of 66. Raising the control-bar cost of its losses from 0.87 to 1 changed nothing.
- Three voters, 2 to 1 for giving the Pact back what round 22 took, over dearer Australian units: Volk hull 0.92 at full damage, Vargr 0.96, Kestrel 0.95. Still 26 to 16 for Australia.
- Then cheaper Pact utes (0.70), tank hunters 1.12 and hound 1.58 damage, `toll` 1.04. Twice that step gave the Pact 25 of 42, so it was halved.
- **Result**: 70 matches on the final rules, Australia 34, Pact 36, median 14.9 minutes. Australia tends to win early, the Pact late.
