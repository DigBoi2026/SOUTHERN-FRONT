# Round 21: what each role should feel like

The request: "I want it to feel more gritty and real and like you're commanding real troops", role by role. Missiles stay "press the button, click a unit", F stays artillery only, nothing is faster on the road, and no direct weapon fires more often.

## Infantry: hidden, patient, deadly
- See further: anti-armour 138 (was 115), anti-air 155 (130), snipers 180 (165), Chocos 132 (115), before `EYES`.
- Reach further: Javelin 158 m (135), Stinger 195 m (165) and a quarter more damage. A Stinger now outreaches a gunship, a Javelin outreaches an Australian tank.
- Indoors they see 18% further, on a lookout roof 42%. The fog opens by the same amount.
- **The roof** (`src/sim/roof.ts`): the first squad into a tall building puts its big weapon on the roof beside the spotter. It sees and shoots from up there, over the houses. A real soldier of the squad stands on the post and the missile leaves his launcher. You see the enemy's roof crew too, once you have spotted them. Under 40% health the roof is no place to stand.
- **Ambush**: set after 10 s without firing (was 20), first volley 80% harder (was 35%) and straighter. A squad lying still in cover is noticed from 28% closer.

## Gunship: in, empty the racks, out
- The salvo is eight missiles in under three seconds (was six in three and a quarter), each a little lighter. They share themselves out over up to four enemies you can see within 75 m of the unit you clicked. Nobody else there: all eight go for the one.
- Then 30% more speed for six seconds after the last missile. The wait is 55 s (45).
- Computer gunships do the same, and leave.

## Tank: armour, one big gun
- 13% more health, thicker front, more rounds fly off the front. The Pact's hover tank stays the thinner one.
- The roof gun fires a long burst each 4.5 s instead of a short one each 1.6 s. Good against squads, under half the main gun's worth.

## Support: shut the ground, shut the sky (`src/parts/x-denial.ts`)
- **Barrage**: ten rounds over a 44 m circle for about 14 s (was five over 28 m), a fifth longer to reload. Enemies inside are pinned: 40% slower on foot, 22% in vehicles, and they shoot 28% slower. The circle stays on the ground while it lasts. White phosphorus lands closer to where you click.
- **Launchers**: select one and its ring shows. Select an aircraft and every enemy ring you know of shows in red. Aircraft inside a truck launcher's ring shoot 20% worse.

## Strikes: exactly there, or all over
- **Exactly there**, cross-hairs on the cursor: Cessna (10 s, was 11), deep rod (6 s, was 7), fuel-air bomb. No scatter at all.
- **All over**: sea strike, nine missiles over 105 m (five over 80); rail storm, twenty-six rods over 100 m (sixteen over 76). Each round is lighter, the whole is heavier, and both pin whoever is under them.
- The Warthog's rounds are a tenth heavier, to keep pace with the tank.

## Balance
First 91 computer matches: Australia 58, Pact 33. The Pact's hunters (13% more health, 12% more damage), Vargr (8% more health) and jump jet (17% more health) were then strengthened. 91 more, fresh seeds: Australia 42, Pact 49, median 15.2 minutes, destroyed per point 0.92 against 1.01.
