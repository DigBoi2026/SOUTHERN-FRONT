# Round 16: more battlefield, better deaths

## Townspeople and the footy match (`x-civilians.ts`)
- Families leave on foot and by car from the first minute until about 7:30; everyone is off the map by about 9:35.
- 22 players and an umpire are playing on the oval at the start. A siren ends the match at 75 seconds, or sooner if fighting comes near, and they run off to the west.
- Civilians and animals are never shown being hurt.

## Battlefield action (`x-fray.ts`)
- Now and then a missile loses its lock, corkscrews into the sky and bursts, hitting nothing.
- Misses glance off roads and walls and whine away. Heavy vehicles throw sparks off bitumen.
- From 8 minutes, empty damaged buildings with nobody near may fall down by themselves. Never the brewery, chip shop, stadium, gym, servo, substation or water tank.

## Ways to go (`src/render/demise.ts`, `x-demise.ts`)
The user asked for unique deaths, and for more to be added over time. Drawing and sound only: by the rules a vehicle is dead at once, and it always comes to rest where the rules put the wreck. The way it goes depends on what hit it, from which side, and the unit's number, so picture and sound agree.

| Name | What is seen | When |
|---|---|---|
| plough | Front two hover plates blown off; nose digs a ring-shaped ditch while the back fans drive it in circles for 10 s; then it blows | Hover vehicle hit from behind (always), sometimes from the side |
| bounce | Fans run away: straight up, over, lands on its back | Hover, side, front or blast |
| surge | Blue arcs crawl over the hull, it lifts and shakes, then a blue-white blast | Hover, side, front or blast |
| skid | Slides round on its belly in sparks | Hover from the side, light vehicles |
| cookoff | Burning propellant jets from the hatches, louder and louder, then the turret goes over the houses | Tracked, mostly from behind |
| toss | Turret thrown at once | Front, blast |
| popped | Turret jumps and drops back crooked in its ring | Front, blast |
| crackle | Belts go first: rounds spit out for six seconds, then a thump | Front, side |
| brew | Smoke, then the fuel goes and burning fuel spreads round it | Behind, front |
| slew | One track dead, the other still driving, spinning on the spot | Tracked, side |
| flip | Blown on its side or roof | Bombs, mines, shells, light vehicles |

Aircraft (`flight.ts`, `plan()`): **tail** (tail rotor gone, spins flat all the way down), **career** (rears up, tears off across the fields and ploughs in), **roll** (over on its back and in).

Ideas not built: a driverless tank rolling on until it hits a house; a hover tank skipping across water; a helicopter autorotating to a hard landing its crew walks away from; a mid-air break-up; a gun that keeps firing as it burns.

To add one: a name in `End`, its length in `LASTS`, a place in `ending()`, a case in `Demise.step`, its sounds in `CUES`.

## Footy Field
- A stadium on one side and the gym on the other are the only buildings at this objective that can be garrisoned. The brewery and chip shop keep theirs.
- The brewery is **"Get That Up Ya" Brewing Co**.

## Flames and explosions
Drawn from press screenshots of Company of Heroes (2006) and World in Conflict (2007): what they share is dirt first, fire second.
- **Flame tongues** (`flame` sprite, kind 7 in `src/render/particles.ts`): drawn from noise in the shader, standing on what burns. Used by ground, building and wreck fires, the bushfire front and the after-burn of a vehicle.
- **Fireballs**: colour follows heat, so they are yellow only deep inside and early, then red through cracks in their own soot. Violet Pact plasma keeps its colour (the heat ramp applies to warm colours only).
- **Howitzer round** (`explosion_arty`): a star of fire at the root, a near-black column of earth, a swarm of clods hanging round it, a low dust skirt, pale wisps afterwards.
- **Bomb** (`explosion_bomb`): a dome of fire with separate black spires thrown out of it. **Vehicle**: a ball that climbs and rolls over, burning scraps, flames left behind.
- **Sound** (made in code): the howitzer burst is a dry crack, a hard overdriven thump, three seconds of falling clods and a roll over the hills. `x-howitzer.ts` plays an incoming tear for each heavy round in its last 1.35 s, near the camera only. It gives the computer nothing.
- Strays climb to about 60 m, no higher: above that they leave the picture.

## Checked
162 tests and `npm run check` pass. 128 computer matches on the final code: Australia 66, Pact 62, median 15 minutes. Simulation 0.77 ms a tick.
