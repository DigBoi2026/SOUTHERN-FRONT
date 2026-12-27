# id | line. Order matters: recordings are cut up in this order.
A1='''match_start|G'day all, Command here. You're clear to move.
match_start|Righto, everyone knows the plan. Look after your mates.
match_start|Radio check. Good. Let's get stuck in.
reinforce_ack|Yeah, righto. Sending them to you now.
reinforce_ack|No worries, they're loading up.
reinforce_ack|Too easy. Reinforcements approved.
reinforce_inbound|Drop zone in sight. Heads up below.
reinforce_inbound|Green light. They're on the way down.
reinforce_landed|We're down, all in one piece.
reinforce_landed|Boots on the ground. Where do you want us?
order_move|Yeah, moving now.
order_move|Righto, on our way.
order_move|No dramas, heading over.
order_move|Yep. Going.
order_move|Copy that. Rolling.
order_attack|Got eyes on. Having a crack.
order_attack|Yeah, I see them. Firing.
order_attack|Righto, let's give them a touch-up.
order_attack|On it. Going in hard.
order_garrison|Heading inside.
order_garrison|Good walls on this one. Setting up.
under_fire|Our forces are under attack!
under_fire|We're copping it here!
under_fire|Contact! They're having a go at us!
under_fire|Taking hits! Could use a hand!
unit_lost|No answer from that squad. They're gone.
unit_lost|We've lost some good people there.
many|We've lost a few there. Pull back if you can.
vehicle_down|We've lost a vehicle. Checking on the crew.
vehicle_down|She's cooked. Crew's getting out.
vehicle_down|That's another one gone. Go easy, will ya.'''
A2='''vehicle_recovered|Got her going again. She's not pretty.
vehicle_recovered|Back in the fight. Try and be nicer to it.
repair_start|Hold still, mate. We'll sort you out.
repair_start|Tools are out. Give us a tick.
arty_plotting|Guns here. Laying on your target.
arty_plotting|Got the grid. Give us a sec.
arty_away|Rounds away! Keep your heads down.
arty_away|Shot out. Stand clear.
arty_splash|Splash. How's that look?
arty_splash|That's landed.
support_called|Yep, that's on its way. Stay clear.
support_called|They've got your mark. Hang tight.
gunrun|Warthog's inbound. Six seconds. Keep off the line!
gunrun|Hog's rolling in. Cover your ears.
support_denied|Nah, can't do that one yet.
support_denied|No good, mate. Try again in a bit.
enemy_armour|Enemy armour. It's a big one.
enemy_armour|Tank! Not one of ours!
enemy_air|Chopper! Get under something!
enemy_air|Enemy air. Who's got the missiles?
enemy_nuke|They've launched a nuke. Move! Get out of there, now!
winning|We're about to win!
winning|We've got them on the ropes. Don't get cocky.
losing|We're going backwards here. We need a point back.
losing|It's not looking flash. Dig in.
last_minute|One minute left. Give it everything.
building_collapse|Whole building's come down. Watch the dust.
fire_spreading|That fire's getting away from us. Keep off the scrub.
power_out|Power's out, right across town.
rain_start|Here comes the rain. You won't see as far.
dust_front|Big wall of dust coming. Stick together.'''
A3='''point_taken|That one's ours. Good work.
point_taken|Got it. Now hang on to it.
point_lost|They've pushed us off. We'll go back for it.
point_lost|Bugger. We've lost that one.
point_contested|They're on our patch. Shift them!
point_taken:Larkrise|We've got Larkrise. Good on ya.
point_taken:School Oval|School Oval's ours. Nice one.
point_taken:Main Street|Main Street's ours. Dig in.
point_taken:Brickworks|We've got the Brickworks. Beauty.
point_taken:Dairy|The Dairy's ours. Hang on to it.
point_lost:Larkrise|We've lost Larkrise.
point_lost:School Oval|We've lost the School Oval.
point_lost:Main Street|We've lost Main Street. Regroup.
point_lost:Brickworks|Brickworks is gone. Pull together.
point_lost:Dairy|They've taken the Dairy. Get it back.
point_contested:Larkrise|They're inside Larkrise. Push them out!
point_contested:School Oval|Trouble at the School Oval!
point_contested:Main Street|They're on Main Street! Who's closest?
point_contested:Brickworks|They're into the Brickworks! Shift them!
point_contested:Dairy|They're having a go at the Dairy!
role_changed|Righto, you're swapped over.
tier_up|Bigger toys just got approved. Have a look.
tier_up|The heavy stuff's open now. Mind your marks.
nuke_fund|That's in the fund. Hope we never need it.
nuke_ready|The big one's ready. Be bloody sure.
nuke_inbound|It's away, and it's ours. Get clear!
nuke_after|Any station, this is Command. Say your name, mate. Anyone.
victory|That's it. We held. Good on ya, everyone.
victory|They're pulling out. We won. Come on home.
defeat|That's it. Pull back. Bring everyone home.
defeat|We've lost this one. Get out in one piece.
tip_open_infantry|Your squad's standing in the open. Get them inside.
tip_bomb_building|They're knocking buildings down. Don't hang about in there.'''
P='''match_start|This is Pact Command. Do try to keep up.
match_start|All units, forward. Let us not dawdle.
under_fire|Our forces are under attack!
under_fire|They are shooting at us. How very rude.
under_fire|We are under fire. Somebody deal with it!
point_taken|That position is ours now. Naturally.
point_taken|We have taken it. As if there were any doubt.
point_taken|Another one for the Pact. How tiresome they are.
point_lost|They have taken our position? Take it back. At once!
point_lost|You lost it? How careless.
point_lost|Well, that is simply embarrassing.
point_contested|They are trespassing. Remove them!
point_contested|There are Australians in our position. Ghastly.
vehicle_down|That vehicle was rather expensive.
vehicle_down|We have lost a machine. Somebody will answer for it.
unit_lost|We have lost a squad. Send another.
unit_lost|They fell over already? Honestly.
winning|We're about to win!
winning|They are quite finished. Do carry on.
winning|Victory is a mere formality now.
losing|This is unacceptable. Do something!
losing|We are losing, to these people? Impossible!
last_minute|One minute remains. Finish them.
enemy_nuke|They have launched? They would not dare!
nuke_inbound|The weapon is away. Such a pity.
victory|It is over. We have won. Obviously.
victory|Run along home, Australia.
defeat|Withdraw. We shall never speak of this.
defeat|They cheated. I am quite certain of it.'''
A4='''ping_attack|Let's hit them there, all of us.
ping_attack|There's a gap there. Who's with me?
ping_defend|Need some bodies here. Help us hold it.
ping_defend|They're coming for that spot. Get ready.
ping_arty|Guns, put something on that for us.
ping_aa|Get some missiles over here, would ya?
ping_repair|Bit banged up here. Anyone got a spanner?
ally_yes|Yeah, on it.
ally_yes|No worries, heading there now.
ally_yes|Leave that with me, mate.
ally_no|Sorry mate, got my hands full.
ally_no|Can't do it. Too far away.
x_aidpost_open|Aid post's open. Send your wounded over.
x_aidpost_gone|We've lost the aid post.
x_change_call|Wind's about to turn. Watch those fires!
x_finalminute_two|Two minutes left. Replacements are coming quicker now.
x_medevac_in|Medevac here. Coming down for your wounded.
x_medevac_out|Got your people. Lifting now.
x_powerlines_job|Substation can be fixed. Send some engineers.
x_powerlines_on|Lights are back on. Good work.
x_rooftop_eyes|Great view from the roof. We'll call your shots.
x_tracks_track|Thrown a track. Cover us while we fix it.
x_tracks_tyre|Blown a tyre. Give us a minute.
x_tracks_fixed|All fixed. Good to go.'''
