# Round 24: the theme song

Asked for: "Dust and Iron" is the theme song; its strong, fast part comes in at key moments of a battle, not overdone; sound effects come before music except in the swelling parts; zooming in to units fades the music away.

## The song (`src/audio/theme.mp3`, the player's own file, untouched)
- 100 beats a minute exactly, no singing, about 3.9 MB inside the game file. Timings are in `SONG` (`src/audio/swell.ts`): build-up 69.0 s, drums 73.8, horns answer 105.0. Pieces join only on bar lines.
- **Menu**: the whole song, on a loop. It starts at the first click or key, because browsers keep a page silent until then. Replaces the menu score made in code.
- **Winning**: the song's last bars and horns. Losing keeps its own quiet music.

## In a battle (`Swell`)
- The strong part comes in for: a point taken off the other side in a fight, your side's Light Brigade, a long big fight (13 units firing, 4 of them yours, for 6 s), and the finish (46 s to go, or the bar at 84).
- Limits: nothing in the first two and a half minutes, 165 s between two, three at most plus the finish. The finish plays 48 s, the others 36.
- It waits for a silence, for the last strike's own music, and while the camera is close to a unit. Never in sandbox, missions or replays.
- 12 computer matches heard from both sides (`scripts/swells.ts`): two to four times a match, always once at the finish.

## The mix
- **Effects first**: the ordinary score drops to about a quarter as the guns get loud (`under`) and comes back after.
- **Except the theme**: for the strong part the score stops and the effects step back to 60% (`room`). The biggest blasts do not.
- **Zoomed in**: all music fades out between 85 m and 38 m from the ground, however busy the fight is. Replaces round 18's rule that it fills back in during a long firefight; the background noise still does.
- The theme sits about 14 dB over the effects at a quiet moment in a live match, and about 45 dB down when zoomed in to 25 m. Measured, not listened to.
