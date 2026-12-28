# Round 15

## Mouse: spacing by drag
Right-press where the group should stop, then:
- **Pull back** (down the screen): spreads out, up to 39 m apart. They face away from the pull, like a drawn bow.
- **Push forward** (up the screen): closes up, as tight as the hulls allow.
- **Sideways or diagonal**: usual 13 m spacing, facing along the drag, as before.
- **Alt held, or one unit selected**: facing only, in any direction.
- A drag that clearly bends is still a route. Easing a straight drag back and forth is not a bend.

The direction is read on the screen, not from the line of travel, so falling back and spreading out still faces the enemy ahead.
The spacing belongs to that one order; a plain right-click uses the usual 13 m. The full map keeps facing only, since up on it is north.

Code: `stance` in `src/ui/route.ts`, `gap` on an order, `layout` in `src/sim/formation.ts`. The computer sides do not use it.

## Australia's final weapon: the Ghost Bat wing
Replaces the nuke (user's choice; supersedes round 14). A wing of uncrewed jets hunts Pact vehicles in the marked area; air-defence trucks thin it out. In `scripts/_bats.ts`, value killed was 83 / 78 / 51 / 3% with 0 / 1 / 2 / 3 trucks. Code: `src/sim/ghostbat.ts`, `src/parts/x-ghostbat.ts`.

## Ground marks, bullets, icons
- `x-wheelmarks.ts`: tyre, track and boot marks by ground type, pressed grass, hover sweep. `x-brass.ts`: spent cases.
- `src/render/slugs.ts`: bullets are solid rounds with a tracer in some of them, not beams. Railguns fire solid darts.
- `scripts/make-icons.ts` draws each vehicle icon from its own model into `src/parts/v-icons.ts`. Run it again after changing a vehicle model.

## Infantry and gore
- New soldier bodies (hands, faces, pouches, straps), a section commander's hand signal, one-arm sprint, a faster dive, eight ways of falling.
- Blasts and heavy rounds take limbs or burst bodies; blood sprays, pools and stains the ground. Switch: Settings, "Blood and gore". Code: `x-gore.ts`, `goregeo.ts`, `infantry.ts`. Drawn only, no rule changes.

## Aircraft
- The Pact's top gunship is the **Kestrel Jump Jet** (`v-kestrel.ts`): four swivelling nozzles, a fixed tail nozzle that lights in cruise, 24 missiles in four pods, moving ailerons, elevons and rudders. Voted: 4-missile ripple, keep the beam, four nozzles, the name.
- The ripple is drawn as four missiles, but the rules still fire one volley with the old plasma shot's figures, so balance is unchanged.
- Helicopters: swash plate, blade cone and disc tilt follow the controls; the Apache's tailplane moves. Code: `flight.ts`, `jets.ts`, `x-jet.ts`.
- Effect names are shared by all parts and the last one loaded wins: check that a new name is free.

## The Outer East: four objectives
Order in `points`: Fish and Chip Shop (starts Pact), Footy Field, Main Street, Brewery (starts Australian). The brickworks is only a place now.
- **Brewery** (`b-brewery.ts`, Get That Up Ya Brewing Co) favours Australia in defence: walled yards, 23 garrison places within 60 m, 27 m of clear view toward the enemy.
- **Fish and Chip Shop** (`b-chippy.ts`, The Golden Batter) favours the Pact: open car park on a rise, 3 garrison places, 80 m of clear view, 54% of the ground out to 240 m in sight.
- **Footy Field**: the circles are on the oval, which has AFL posts, floodlights and a fence with gaps. Fair to both.
- Brick walls slow vehicles (`nav.ts`). New point names use the general taken/lost radio lines; no new speech was made.
- Home points rarely fall (brewery about once in 17 matches): the middle two decide the match.

## Balance
192 computer matches on the final layout: Australia 103, Pact 89 (54:46), median about 15 minutes. Sets of 48 to 64 swung from 42:22 to 21:27, so judge the balance on well over 100 matches, not 60.
