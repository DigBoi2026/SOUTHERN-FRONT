# Round 27: a real deployment, four even points

The request: units should land and be placed during the countdown, and both teams should have a fair shot at all four points.

## Deployment (`world.ts`: `rules.deploy`, `left`, `stepDeploy`)
- The 30 seconds are now part of the rules, not a pause in the game. Units land 1.5 seconds after the order, drive, load up and take orders.
- **Nobody crosses the front edge of their landing zone.** It is drawn as a dashed line. Units with orders beyond it wait there and set off by themselves at zero.
- No firing, support, income or capturing. Changing role is free. A unit sent back is refunded in full at once; trading units cannot make points.
- Computer commanders deploy on the same terms, on both sides.
- `time` and `tick` stay at 0 until it ends, so nothing that goes by the clock starts early. Orders are logged under `at` (negative before the start), and **Start now** is a logged order (`go`), so replays match.
- Missions, and any battle without `rules.deploy`, start as before. Skirmish, sandbox and spectating use it.
- The countdown is one line under the score bar until the last five seconds.

## Points (`bigeast.ts`)
This replaces the home points of rounds 18 to 25.
- The Brewery moved into the old brickworks at (1474, 1024) and the Fish and Chip Shop to a car park off Boundary Road at (1778, 1000). With the Footy Field and Main Street, all four stand along the middle.
- They keep their character: walls and big buildings at the brewery, an open car park at the shop.
- Both landing zones are equally deep, and both sides land at the same place along the map, opposite the middle of the points.
- Drive times from the two landing spots differ by 3 to 7 seconds (12% at most), on foot by 5% at most. `tests/round27.test.ts` holds this.
- The old sites are now a dairy yard and corner shops.

## Messages
On-screen messages, unit tags and the sergeant's lines go by `w.now`, which keeps moving while the battle clock stands still.

## Balance
Even points favoured Australia: 46 to 18 over 64 computer matches. Its vehicle hulls went from 0.88 to 0.83 of a Pact-grade hull (`pace.ts`).
- 64 matches each: 0.85 gave 38 to 26, **0.83 gives 37 to 27** (58% Australia). A mild lean remains, and thinner hulls no longer shift it much.
- **Prices were left alone.** Small price rises together with thinner hulls swung matches hard to the Pact (0.87 hull / 0.90 price: 23 of 33; 0.84 / 0.93: 30 of 33). The cause was not found; opening purchases were the same.

## Checked
- 303 tests, all part checks, and 64 matches on the final figures: median 13.7 minutes, one ran to time.
- In the game: both sides, Start now, 1280 x 720 and 1920 x 928, sandbox. A replay reproduced a match exactly from the deployment to 20 seconds in.
