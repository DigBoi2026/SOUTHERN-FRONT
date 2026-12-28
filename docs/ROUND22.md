# Round 22: 23 play notes

From two sets of notes made while playing round 21. Each line says what changed and which older decision it replaces.

## Landing and points
- **One landing zone**: a rectangle the full width of the map, from your own home point back to your own edge (`World.dropZone`). Replaces landing circles round every point you hold. No landing within 60 m of a circle the enemy holds.
- **Quick drop**: a faint ring behind home shows where troops land until you choose; the first drop still asks. After the first drop, reinforcements go to the same spot with one click. The ring stays on the ground at all times except in the reinforcement menu. Click it to choose another spot.
- **Capture at once**: a unit in both circles with no enemy in either takes the point there and then, and that is where the big score is (`CAPTURE`). Replaces the timed capture.
- **The longer you stay, the more is dug in**: up to five works a circle, at 20, 60, 115, 180 and 250 s (`DIG`). Was three.
- The point is called Brewery. "Get That Up Ya" is only the sign on the building.

## Firing
- Everything fires slower again: a burst, then a longer pause (`WEIGHT`), and each shot carries what the pause took away.
- Artillery is one click, one round, with one count at the mark. The gun stays ready for the next click. Replaces the salvo on F.
- The swarm truck launches from a single press and picks the dearest enemy in sight within 230 m. With none in range it stays aboard, since it only goes once.

## Supports
- **Naval strike** (Australia only): ten salvos of three heavy shells over half a minute, anywhere in a 115 m circle. No guidance and nothing shoots it down. Replaces the sea strike's missiles, and the Pact's Dart salvo is gone.
- **Ghost Bats**: three jets across the whole map, three fast passes, picking off what they see. Replaces the circling wing.
- **Rail storm** (Pact): a long salvo of thirty rods.
- **Golem walking tank** (Pact, new): dropped from orbit, yours to command, one a side at a time. It walks; it does not hover.
- Gun runs are placed by their middle and turned any way.
- The Cessna leaves a real crater.
- Deep rod and the Warthog run were praised in the notes: leave them alone.

## Controls
- U gets everybody out. Click a squad, then a vehicle's card, and it boards.
- With infantry selected the pointer becomes a shield over cover they can enter, and buildings and trees nearby show small shields.
- One countdown for each strike, at the mark.

## Looks and sound
- **Shield dome**: shots end on the skin (`src/render/skin.ts`) with a flash, rings through the hexagons, a deflected streak and a falling pulse of sound. By the rules 30% of a hit still gets through.
- **Whirring**: two thirds of it was one turbine loop. Tanks, hover craft, aircraft going down, beams, drones and the repair swarm have new engine sounds made of roar and rattle instead of whine. All in code.
- **Fire** is layered with soot and embers (`particles.ts`). **Late game**: standing smoke from about 6:40, full by 13:20 (`x-pall.ts`), kept 110 m from the camera so units stay readable.
- **Fuel-air bomb**: larger fireball, dust front and a tall black mushroom that stands for most of a minute.
- **Sub-soil strike**: sheets of earth for four seconds, with hulls, logs and building pieces thrown and landing (`x-thrown.ts`). Never civilians.
- **Pact jets**: legs up behind flush doors, slimmer hulls.
- **Golem**: `v-walker.ts`, walk in `src/render/stride.ts`, footfalls and arrival in `x-walker.ts`. An original design.

## Settled by three voters
- Only Australia keeps a naval strike; the Golem stays until killed, one a side; Rail storm covers a circle and not a line; a faint landing ring shows before the first drop. All 3-0.
- Balance, 3-0 for half of each: Golem health down 10%, Vargr hull 0.93 to 0.90, Javelin squads do 6% more. It was not enough (23 to 43 in 66 matches). Same seeds without the Golem gave the same lead, so it is not the cause.
- Then, 3-0 each: Volk hull 0.90 to 0.855 and damage down 5%; and an Australian loss moves the control bar 13% less (`NUMBERS.toll`), because an army built to be more numerous loses 15% more kit.
- Computer commanders look at every group of enemies for the naval strike and the fuel-air bomb, not only the first, and no longer fear air defence for shells.
- The Pact pulls ahead late: Australia holds more ground for nine minutes, the Pact after fifteen. If balance slips again, look at its late units first.
- **Result**: 111 matches on the final rules, Australia 51, Pact 60, median 15.2 minutes.
