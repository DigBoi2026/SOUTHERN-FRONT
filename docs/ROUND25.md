# Round 25: ten play notes

From the notes panel, batch 2026-12-29-13-14-56. The player also chose: **all sound effects stay made in code**.

## Controls
- **F fires one round.** After it is placed, fire mode is off; pick it again for the next. While every gun is loading, F says "Next shot in N s" instead of arming. The same count is over the gun and on its buttons (`x-nextshot.ts`).
- **Orbital lance** opens on the strongest enemy its side can see within 38 m of the mouse (price, weighted by health), holds it until it is dead, hidden or 52 m away, then takes the next. With nobody there it follows the mouse as before.

## Trenches (`sim/trench.ts`, `x-trench.ts`)
- Chocos: Dig in takes 2.5 s and leaves a real trench. Walk off halfway and nothing is left.
- Any one squad on foot, from either side, can use it: right-click it. A shield marks a free one.
- In it: half damage for Chocos, 35% less for others, and 20% harder to see. A blast of 4 m or more on top of it caves it in.
- On roads and yards it is sandbags only. At most 40 on the map, 10 m apart.
- The computer's Chocos dig when they reach the fight, and stay down for up to 80 s.
- The scrapes other squads make by themselves (`x-digin.ts`) are unchanged.

## Ghost Bats (`sim/ghostbat.ts`)
- Three together, one pass, 270 m/s: high over their own edge, a dive to 17 m, six missiles each, out over the far side. About eight seconds. Replaces round 22's three passes over the whole map.
- They only look within 200 m of the mark. Radio lines for the way in, a kill, the way out and a loss, heard by the caller only. **Text only for now**: no voice recordings yet (no credits left).

## Landing
- Both sides come down 150 m to the right of their nearest point as they face the enemy (`World.landX`), not straight behind it. The points have not moved; the shops are built around them. You can still land anywhere in the zone.

## Stagger
- The yellow brackets, the "Crew rattled" and "Shaken" tags and the turret jitter are gone. Every vehicle now moves with the blow, away from it (`render/jolt.ts`): tracks rock and swing, wheels roll, hover hulls drop an edge, the Golem braces a leg, aircraft are knocked aside and catch it. The rules of round 23 are the same.

## Fixed
- Parachutes of dropped squads flew off across the map: all of a squad's canopies were folded up around the corner of the map. Each now folds where it lands.

## Sound: heavier and plainer, all in code
- Pact weapons are a crack, weight and torn air. No warbles or sweeps. The infantry railgun is still a fast whip crack.
- Guns and blasts start harder, carry more low-middle and end darker, with extra takes for the big ones. Metal and domes clank and thump; pings, chords and falling whines are gone. Buttons are switches, canvas and knocks, much quieter.
- The effects as a whole are a little darker (`audio.ts`: +2 dB at 240 Hz, -3 at 3.9 kHz and from 8 kHz) and may peak softly.
- **Rain** is about 16 dB quieter, 24 when zoomed in, a low wash with no separate drops. Thunder is one low roll about once a minute.
- Measured, not listened to.

## Checked
64 computer matches: Australia 34, Pact 30, median 14.8 minutes.
