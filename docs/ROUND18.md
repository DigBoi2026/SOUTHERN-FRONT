# Round 18: things worth keeping

Asked for: units with more weight whose loss is felt; an easier game with things grouped for the player; infantry who can be set up to hold a point until real heavy vehicles arrive; rounds glancing off the main battle tank while others go down faster; the Apache's main missile salvo under the player's control; far more different supports, with four in common.

## Grouped buying
- Each infantry squad in an order brings one ride (gun utes or the Bushmaster for Australia, the Drover carrier for the Pact) at half price, with no charge for another class. `orderCost` in `sim/units.ts`.
- The Bushmaster/Drover is back on sale, takes half a place and carries one squad. The Australian ute carries one squad on its tray. The Pact's scout robot carries nobody.
- Squads bought with a ride land inside it.
- Ready-made groups head the buy panel, by class and side (`GROUPS`). One click fills the list.
- Everything in one order gets the next free number key.

## Holding a point (`parts/x-hold.ts`)
- A squad still for 12 seconds on a point its side owns, or in a building beside it, is Holding. Direct fire does 42%, blasts 70%. A main battle tank's fire does 160%.
- They build a sandbag wall facing the enemy. It stacks with digging in, within the limit all rules share (35%).

## Glancing hits
- A shell from the front of a main battle tank glances off 42% of the time, from the side 16%, from behind never; missiles 0.6 of that; special rounds always bite. 10% of the damage still gets in. The Pact hover tank gets 55% of those chances (thin plate).
- Light vehicles take 84% of a direct hit, up from 70%. The main battle tank's gun and anti-tank squads hit harder.

## Names (`parts/x-names.ts`)
Every unit the player buys has a name, kills and time in the field. Losing one dims the colour, drops the music and says who it was. The debrief lists them. No rule changes with it.

## Steered fire (`sim/guided.ts`, `parts/x-guided.ts`)
- (Replaced in round 19: the salvo is now clicked onto a unit and follows it, and F is for artillery.) F on the Apache and the Kestrel, then a click on the map: eight missiles, 2.6 seconds in the air, counted down on screen. They land on the spot clicked. Hold F and they follow the mouse instead. Those not yet launched are lost with the aircraft.
- The orbital lance is steered the same way, at 9 m a second for 7 seconds.
- The command is `steer`, so replays repeat it. Computer commanders steer at what they can see.

## Heavier fire
Fire missions do 35% more damage with 20% wider blasts. The Apache's rockets, the main guns and anti-tank squads hit harder.

## One special each (`EXTRA` in `sim/units.ts`)
Every unit without an answer to some class now carries one single-shot special against it, on F (R for the drone truck): airburst for tanks and IFVs, recoilless rifle for soft vehicles, Javelin or thermobaric rounds for squads, and so on. Long wait between shots.

## More bush (`parts/bigeast.ts`)
Sixteen stands of gums to garrison (was eight) and thirteen pairs of thickets on the ways in to every point, clear of the roads, on soft ground so squads can dig in. None can be garrisoned near the oval. They draw from their own dice, so the rest of the map did not move.

## Numbers against armour (`NUMBERS` in `sim/pace.ts`)
Australia fields six where the Pact fields five. Its vehicles and aircraft keep 88% of their hull. Weapons are untouched.

## The Light Brigade (`sim/brigade.ts`, `parts/x-brigade.ts`)
Australia only. Click a circle of your own troops, then anywhere on the map. Four seconds later they are there, 6 to 25 m apart, facing any way, unable to act for 2.5 seconds. Vehicles go too, with whoever rides in them. Aircraft, garrisons and other players' units stay. Nothing glows that should not: dust runs inwards, the air ripples, one crack, burnt grass at both ends.

## Sound
No tones left in the interface: clicks are switches, orders are a keyed handset, a point taken is a hatch, boots and a radio, a point lost is something falling a long way off. Points no longer make a noise at all. Guns, rockets and explosions go through one last stage, `rough` in `parts/a-sfx.ts`: overload, torn air, more weight, less glass on top. All made in code.

## Supports
| | Australia | Pact |
|---|---|---|
| Shared | Recon drone, Smoke, Bunker buster, Sea strike | Shrike, Black fog, Deep rod, Dart salvo |
| Own | Cessna, Bushfire, Fuel-air bomb, Gun run, Low pass, the Light Brigade | Orbital lance, Rail storm, Drop pods, Repair swarm, Shrike run |
| Final | Ghost Bat wing | Blackout pulse |

Round 20 changed this on request: the buster is the Pact's alone (Deep rod) and the Pact's final weapon is the sub-soil strike. See ROUND20.md.

The shared four and the Pact's new four were picked by the player from a list. The old `lance`, `airborne` and `repair` stay for the missions; the skirmish ones are `skylance`, `pods` and `mend`.

## Balance vote
Before it, computer matches ran 30 to 10 for the Pact. Five sub-agents voted: 3 to 2 for ending the discount on the Pact's hover tank, Kestrel and carrier (first 1.02, 1.04 and 1.03 of the base price), with cheaper Australian ground vehicles as second choice. An 8% cut went too far (38 to 25 for Australia), so it is 4%, gun utes excepted (`NUMBERS.price`). That still gave 60 to 31 for Australia, so the Pact three settled at 0.95, 0.99 and 0.99.

Drop pods had also been landing on points from the first seconds. They now wait like every other computer strike (`FIRE_HOLD`). Final run, 91 matches: Australia 40, Pact 51, median 15.4 minutes. That is within what chance gives an even game.

## Tarrin Park (`LINKS` in `parts/bigeast.ts`, `parts/b-club.ts`, `parts/x-sprinklers.ts`)
The northern landing area is a golf course: striped fairways, bunkers, flags, buggies, cypress, and a country club that squads can garrison. Eighteen big sprinklers throw 22 to 26 m arcs that bend as the head turns. A near miss breaks the pipe and it gushes. The water is only drawn; it changes no rule. Laid last, on dice of its own, so the rest of the map did not move.

## Cards
Right click on a unit's card: the camera goes straight to it and it is selected.

## Dev notes in every copy (`src/dev/notes.ts`, `src/dev/link.ts`)
The button is now in release builds too. Notes are banked, then sent together. Where they go depends on the copy:
- Dev server on this computer: straight to Claude, as before.
- The hosted page: its own store (`notes`, `batches`, `replies`; owner only) with pictures and match logs as assets. Claude reads `batches`, then writes to `replies` and sets `seen`.
- A downloaded file: banked in the browser, saved as one JSON file. `npx vite-node scripts/notes-import.ts <file>` turns it into a batch here.

## Easier
On Recruit and Regular your own side is one level better than theirs, and those two levels of enemy think a little more slowly.
