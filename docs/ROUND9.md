# Round 9: hover army, dogs, senior NCOs, and a playable Pact

- **Sides**: `Setup.side` (0 Australia, 1 Pact) on the Skirmish screen. A Pact player gets Pact prices, units, strikes, radio and NCO. The missions stay Australian.
- **Units**: three main battle tanks affordable by mid game. M1A1 Reserve and Redback are off sale. New and cheap: bomb dogs and .3030 militia. Gun dogs on both sides.
- **Pact**: every vehicle hovers except the cheapest; helicopters are tilt-fan VTOLs. Strikes are the orbital lance, kinetic rod and rail storm.
- **Movement** (`src/render/motion.ts`, `gunner.ts`): gaits, sway, recoil, and a slouch-hat gunner who comes up to fire.
- **Senior NCO** (`src/audio/nco.ts`): RSM or Sergeant Major, skirmish and sandbox only. Scripts `voices/nco-lines.json` and `voices/pact-radio.json`; `voices/nco.py` rebuilds the clips.
- **Radio**: you hear your own side only. `PACT_VOICE` is used when the player is the Pact.
- **Missions**: the Pact keeps a slower rate of strikes, with no lance and no bomb dogs. Night Desk has easier holds, more points and a longer clock.
- Measure with `scripts/now.ts`, `scripts/kinds.ts` and `scripts/campaign.ts`.
