# Round 26: countdown, corner panels, anti-air

From the notes file of 2026-12-29 23:59 (five notes; the fifth, at 3:19 over the Fish and Chip Shop, had no text).

## A 30-second countdown (`game.ts`: `hold`)
- Skirmish and sandbox start with the world standing still. Look around, pick a role, order your first units; they come down once it starts. **Start now** or Enter skips it, pausing pauses it.
- One low thud for each of the last five seconds, then distant guns, "Battle begins" and Command's word. All in code; the voice lines are existing recordings.
- It is a wait in the game, not in the rules: the battle still begins at tick 0, so replays, spectating, missions and computer matches are unchanged.

## Menu music (`audio/swell.ts`: `MENU`)
- Starts at the build-up of the theme song and loops its strong half (29 bars), not the slow opening. The swelling parts in a match are unchanged.

## Aircraft against aircraft
- **Attack helicopters have no weapon for aircraft except the laser.** Apache: chain gun, Hellfires and top-level pods do nothing to aircraft, and it lost Sky shot. Its one special is the rocket salvo. The Pact Kestrel keeps its heavy laser as its only answer.
- **The second dearest helicopter is the best at it**: the Tiger's Mistral does 230 (was 125) every 6.5 s out to 200 m; the Talon likewise outranges and outguns the rest of its side.
- Computer air commanders ask for that helicopter once they have seen enemy aircraft.

## Corner panels, after World in Conflict (`hud.ts`, `hud.css`)
The layout is theirs, the look is ours: ink plates, bone type, an ochre road-sign diamond for the badge. None of their artwork is used.
- **Top left, support:** points, and a bar to the next one you cannot afford. Click or Tab drops down a column of picture, name and price. A light sweep over a tile shows how long it has left. It still folds away after 20 seconds.
- **Top right, reinforcements:** points in hand, then points on their way back (`901 ‹173`), and when the next drop or income step comes. Click or B drops down the roles, units two across with prices, other roles smaller beneath, your order with its free places, and the landing button.
- The big Reinforce button at the bottom right is gone. The team list sits under the right plate while the panel is closed. Dev notes moved beside the support column.

## Checked
64 computer matches with the final figures: Australia 29, Pact 35, median 15.1 minutes. An earlier 64 came out 26 to 38, so the Pact laser went from 0.65 to 0.45 against aircraft and the Talon's hull from 0.85 to 0.8.

Sound cues were checked for timing, not listened to.
