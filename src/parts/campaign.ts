// Story campaign: "Leave the Light On".
//
// Two people carry it. Capt. Nell Hallam teaches geography and coaches the under-twelves in an outer
// Melbourne suburb called Carrow Vale; she is your infantry commander. Priya Nair, her wife, runs the
// night desk for the electricity network. One of them is asked to hold ground and the other is asked to
// turn it dark. A third hand, a Pact corporal who was a baker, is only ever met on paper.
//
// Script notes. A line is on screen for about five seconds, so spoken lines stay under 125 characters.
// Events tied to the last required goal never run (the match has ended), so every pay-off sits one goal early.
// `hold` goals start counting when they are revealed, which is how the story gets its pauses.
import type { Action, Mission, Slide } from '../sim/missiontypes';

export const CAMPAIGN_TITLE = 'Leave the Light On';

const NELL = 'Capt. Nell Hallam', PRIYA = 'Priya Nair', CMD = 'Command', TACE = 'Cpl. Oren Tace, Meridian Pact';
const nell = (t: string): Action => ({ say: [NELL, t] });
const priya = (t: string): Action => ({ say: [PRIYA, t] });
const cmd = (t: string): Action => ({ say: [CMD, t] });
const voicemail = (speaker: string, place: string, text: string): Slide => ({ kind: 'voicemail', speaker, place, text });
const brief = (place: string, text: string): Slide => ({ kind: 'brief', speaker: CMD, place, text });
const radio = (speaker: string, text: string, place?: string): Slide => ({ kind: 'radio', speaker, text, place });
const note = (speaker: string, place: string, text: string): Slide => ({ kind: 'note', speaker, place, text });

// ---------------------------------------------------------------------------------------------- 1
const banksiaCourt: Mission = {
  id: 'c1-banksia-court', title: 'Banksia Court', map: 'outereast', date: '14 October 2035', place: 'Carrow Vale, outer Melbourne',
  role: 'infantry', startRP: 2000, startCP: 6, allies: 2, enemies: 0, owners: [-1, -1, -1], limit: 840,
  intro: [
    voicemail(PRIYA, 'Received 5:52 am', 'It\'s me. They\'ve kept the whole night desk on, so I\'m still in the city. Con next door says he isn\'t leaving, he\'s watering. Can somebody talk to him? The spare key is under the dead fern. I left the porch light on. I know. I manage demand for a living.'),
    brief('Carrow Vale, 9:40 am', 'Meridian Pact troops crossed the ranges overnight and are coming down the highway through Carrow Vale. Eleven thousand people live there. Forty buses are taking them out by the south road, and the south road runs past the shops.'),
    brief('Your task', 'Parachute in, take the Shopping Strip and keep it until the last bus is through. You have infantry and brick walls. In the open, a squad lasts seconds. Behind a shopfront, it can hold a street.'),
    radio(NELL, 'Boss, it\'s Hallam. I should say this before we jump. I live here. I coach the under-twelves on that oval. If it gets in the way of the job I\'ll tell you, but mostly it means I know where the back lanes go.', 'Aircraft, eight minutes out'),
    note(NELL, 'Inside cover of a field notebook', 'Goal pads are still in my shed. Return library books. Con, number 12: lemon tree, bad hip, won\'t take an order but will take a favour.'),
  ],
  goals: [
    { id: 'shops', kind: 'capture', point: 1, text: 'Take the Shopping Strip: a squad in the shops on each side' },
    { id: 'dig', kind: 'hold', point: 1, seconds: 50, after: 'shops', text: 'Hold the strip against the first probe' },
    { id: 'guns', kind: 'destroy', count: 7, after: 'dig', text: 'Break the main attack. Press Tab to call artillery' },
    { id: 'bus', kind: 'hold', point: 1, seconds: 100, after: 'guns', text: 'Keep the strip until the last bus is through' },
    { id: 'oval', kind: 'capture', point: 0, optional: true, after: 'dig', text: 'Take the Footy Oval so the buses can turn there' },
  ],
  events: [
    { at: 1, do: [{ spawn: { team: 0, units: ['rifle', 'rifle', 'at', 'at'], x: 320, z: 426, chute: true } }, nell('Canopies open. You can give us orders while we\'re still in the air.')] },
    { at: 13, do: [nell('Drag a box around the squads, then right-click a shop. We\'ll go in through the front.')] },
    { at: 26, do: [nell('The strip has two ends, either side of the roundabout. It\'s only ours with somebody at both.')] },
    { at: 50, do: [nell('If you need more people, press B, pick a squad and choose where it lands.')] },
    { at: 75, do: [{ spawn: { team: 1, units: ['rifle'], x: 320, z: 214, to: [330, 300] } }, nell('Movement, north end of the main road. On foot. They\'re walking down past the school.')] },
    { goal: 'shops', do: [nell('Shops are ours. Stay behind the brick and let them cross the road.'), { spawn: { team: 1, units: ['rifle', 'rifle'], x: 320, z: 214, to: [320, 304] } }] },
    { goal: 'dig', do: [nell('Aircraft. Get out of the shops north-east of the roundabout. Out the back, now.'), { strike: { team: 1, id: 'precision', x: 358, z: 303 } }, { cp: 14 }, { rp: 400 }] },
    { goal: 'dig', do: [nell('That\'s the trouble with a good building. They can see it too. When they find you, move.'), cmd('Guns are laid on. Press Tab, choose the barrage, and aim where they will be in eight seconds.'), { spawn: { team: 1, units: ['rifle', 'rifle', 'rifle', 'bushmaster'], x: 320, z: 214, to: [320, 306] } }] },
    { goal: 'guns', do: [nell('They\'re pulling back past the church. Leave the ones carrying people.'), cmd('Six buses still to come. Keep the strip open.'), { spawn: { team: 1, units: ['rifle', 'm113', 'rifle'], x: 440, z: 214, to: [366, 308] } }, { cp: 8 }] },
    { goal: 'oval', do: [cmd('First buses are turning on the oval. That\'s twenty minutes saved.'), nell('Tell them to mind the centre square. No, don\'t. It\'s fine.'), { cp: 6 }] },
    { lost: 1, do: [nell('We\'ve lost an end of the strip. Go around through the lanes and take it back.'), { rp: 250 }] },
    { at: 255, do: [cmd('Bus thirty-one reports an elderly man with a bag of lemons who will not sit down.'), nell('That\'s Con. Thank you. That\'s very good news.')] },
    { at: 330, do: [nell('There\'s a Pact squad in the bakery cellar with their hands up. Let them stay down there until it\'s quiet.')] },
    { at: 700, do: [cmd('Two minutes and the road south has to close. Finish it if you can.')] },
  ],
  outroWin: [
    radio(CMD, 'That\'s the last bus. Ten thousand, eight hundred and something. The council will want the exact number and I\'d like them to have it.', 'Carrow Vale, evening'),
    note('Left on the counter, Vale Bakery', 'In pencil, careful English', 'We took eleven loaves. We have none of your coins. I am a baker also, and your oven is better than ours. O. Tace, corporal.'),
    voicemail(NELL, 'To Priya, 9:14 pm', 'Con\'s on a bus. We held it. And now they\'ve told us to leave it, tonight, because the line\'s moving back to the river. I drove past the house. The light was on. I didn\'t stop, because if I\'d stopped I would have turned it off.'),
    voicemail(PRIYA, 'To Nell, 11:58 pm', 'I got your message. I have to drop the eastern feeders at midnight so they can\'t use them. That\'s us. That\'s our street. I wanted to be the one to tell you. Two minutes. All right. Going now.'),
  ],
  outroLose: [
    radio(NELL, 'The strip\'s gone and the road\'s cut. Nine buses turned around. They\'ve gone back to the school, and the people are getting off and sitting in the hall in rows, like it\'s assembly.', 'Carrow Vale, afternoon'),
    voicemail(PRIYA, 'Not delivered', 'It\'s me. I can see on the board that our street still has power. That\'s all I can see from here. Ring me when you can.'),
  ],
};

// ---------------------------------------------------------------------------------------------- 2
const kettleSiding: Mission = {
  id: 'c2-kettle-siding', title: 'Kettle Siding', map: 'harvest', date: '8 December 2035', place: 'Kettle Siding, Wimmera',
  role: 'armour', startRP: 2300, startCP: 8, allies: 1, enemies: 1, owners: [0, 0, 1], limit: 900,
  intro: [
    brief('Wimmera, Western Victoria', 'Eight weeks on. The Pact has swung west to go around Melbourne, and what lies west is wheat. The silos at Kettle Siding hold most of the district\'s harvest and the only rail loader still working.'),
    brief('Your task', 'You have armour. Keep the front of a tank toward the enemy and use the range out here. Hold the silos, take the Shearing Sheds, and stop the armoured column that is coming down the north road.'),
    voicemail(NELL, 'To Priya, 6:20 am', 'It\'s forty-one degrees and I have wheat in my socks. The farmer\'s name is Merv. He asked if the tanks could please use the headland and not the crop. So there are sixty-tonne vehicles going around the edge of a paddock in single file. I nearly rang you just for that.'),
    voicemail(PRIYA, 'To Nell, 2:05 pm', 'I played it to the whole desk. Listen, there\'s a hot northerly this afternoon, I can see it in the load. Every aircon in the state. If something catches out there it will move faster than you can. Please don\'t park in the wheat. I agree with Merv.'),
    note('Merv Aldous', 'Taped to the homestead door', 'Tank water is good. Dog is friendly. Shed door sticks, lift then push. I am at my sister\'s in Horsham if the place is still here after.'),
  ],
  goals: [
    { id: 'sheds', kind: 'capture', point: 2, text: 'Take the Shearing Sheds' },
    { id: 'column', kind: 'destroy', count: 16, text: 'Stop the Pact column: destroy 16 units' },
    { id: 'silos', kind: 'hold', point: 1, seconds: 420, text: 'Hold the Grain Silos for seven minutes in all' },
    { id: 'farm', kind: 'keep', point: 0, seconds: 360, optional: true, text: 'Do not let Merv\'s Homestead fall before 6:00' },
  ],
  events: [
    { at: 2, do: [{ spawn: { team: 0, units: ['abrams', 'boxer'], x: 318, z: 462 } }, nell('My people are in the silos and the station. We can hold a building. We can\'t hold a paddock.')] },
    { at: 16, do: [nell('That part\'s yours. Press G and click to advance and stop for anything on the way.')] },
    { at: 24, do: [{ spawn: { team: 0, units: ['rifle', 'at'], x: 318, z: 370 } }] },
    { at: 70, do: [{ spawn: { team: 1, units: ['boxer', 'hawkei'], x: 324, z: 160, to: [322, 296] } }, nell('Dust on the north road. Light vehicles first. They\'re having a look at us.')] },
    { at: 170, do: [{ spawn: { team: 1, units: ['m1a1', 'redback'], x: 324, z: 130, to: [326, 300] } }, cmd('Main column is on the road. Heavy armour. Try to be on its side, not in front of it.')] },
    { at: 215, do: [{ strike: { team: 1, id: 'arty', x: 256, z: 300 } }, nell('Rounds coming in west of the silos. That\'s standing wheat.')] },
    { at: 240, do: [nell('It\'s caught. Wind\'s behind it and it\'s coming our way. Get off the crop and onto the road.'), nell('The Pact blokes in that paddock are running too. Let them run.')] },
    { goal: 'sheds', do: [nell('Sheds are ours. There\'s wool in here from last season, still in bales.'), { cp: 10 }, { spawn: { team: 1, units: ['bushmaster', 'rifle'], x: 604, z: 320, to: [530, 284] } }] },
    { at: 300, do: [{ spawn: { team: 1, units: ['abrams', 'm1a1', 'as10'], x: 324, z: 120, to: [334, 300] } }, cmd('Second group: two tanks and an ammunition carrier. This is what they were saving.')] },
    { goal: 'column', do: [cmd('Their column has stopped. Drivers are getting out and walking north.'), nell('Copy. Nobody\'s shooting at them from here.')] },
    { lost: 1, do: [nell('They\'re in the silos. That\'s a year of bread. We need to go back in.'), { rp: 400 }] },
    { lost: 0, do: [nell('They\'ve got the homestead. The dog\'s come over to us. Seems to be his own decision.')] },
    { at: 390, do: [cmd('Rail says the loader is still running. The driver would like to know if he should stop.'), nell('Tell him no. Tell him to go as fast as he likes.'), { cp: 8 }] },
  ],
  outroWin: [
    radio(CMD, 'Fourteen hundred tonnes went out tonight. The front wagon was still smoking. They hosed it at Ararat and sent it on.', 'Kettle Siding, after dark'),
    note(TACE, 'Letter found in a knocked-out Drover, unposted', 'Mother, you would like it here if it were a different year. I rubbed a head of wheat in my hand and it was nearly ready, twelve parts water, perhaps less. Today they had us fire into it. I said nothing. I am writing it to you so that I have said it to someone.'),
    voicemail(NELL, 'To Priya, 10:40 pm', 'We found a letter. The interpreter read it out and then nobody could think of anything to do, so I\'ve put it in my notebook. I think it\'s the bread man. Merv\'s house is standing. Lift, then push.'),
  ],
  outroLose: [
    radio(NELL, 'The silos are burning from the inside. You can smell it from ten kilometres. It smells like toast. I wish it didn\'t.', 'South of Kettle Siding'),
    voicemail(PRIYA, 'To Nell, 7:30 pm', 'I saw the feeder trip and I knew which one it was. You don\'t need to ring. Just text me a full stop or something.'),
  ],
};

// ---------------------------------------------------------------------------------------------- 3
const shiftChange: Mission = {
  id: 'c3-shift-change', title: 'Shift Change', map: 'ironcountry', date: '19 January 2036', place: 'Marlow Ridge, Pilbara',
  role: 'support', startRP: 2100, startCP: 10, allies: 1, enemies: 2, owners: [0, -1, 1], limit: 1000,
  intro: [
    brief('Marlow Ridge, Western Australia', 'A second Pact force landed on the north-west coast at New Year. It has stopped at the Marlow Ridge mine, because Marlow Ridge has fuel, workshops and the only water for ninety kilometres.'),
    brief('Your task', 'You have the support group: guns, ammunition and recovery. A knocked-out vehicle is not a dead one if a Hercules reaches it first. Fire, then move. The moment your guns speak, theirs know where you are.'),
    note(NELL, 'Letter, no phone coverage', 'Priya. Four hours in the back of a plane to be in the same country. Everything is red, including me. There are shift rosters still up in the workshop, and somebody called Tegan owes everybody a slab. I\'ve been thinking of you doing the crossword at the desk in the dark.'),
    note(PRIYA, 'Reply, carried by a freight pilot', 'Nell. They\'re closing the city control room and sending us to the backup site in Tarrawee. It\'s in a basement beside a substation and there is one window, which looks at a wall. I\'ve packed the good torch and the fern. Yes, the dead one. It\'s got a leaf.'),
    radio(NELL, 'Boss, there\'s a dust front due, maybe an hour out, maybe ten minutes. When it comes, nobody will see past the bonnet. If you want to move something slow, that\'s when I\'d do it.', 'Workshops, 11:15 am'),
  ],
  goals: [
    { id: 'pit', kind: 'capture', point: 1, text: 'Take the Ore Pit and its water' },
    { id: 'battery', kind: 'destroy', count: 2, unit: 'huntsman', text: 'Silence the Pact battery: destroy 2 Molot howitzers' },
    { id: 'water', kind: 'hold', point: 1, seconds: 300, after: 'pit', text: 'Hold the Ore Pit while the tankers fill' },
    { id: 'shops', kind: 'keep', point: 0, seconds: 300, optional: true, text: 'Do not let the Workshops fall before 5:00' },
    { id: 'camp', kind: 'capture', point: 2, optional: true, after: 'pit', text: 'Take the Camp' },
  ],
  events: [
    { at: 1, do: [{ spawn: { team: 0, units: ['huntsman', 'as10', 'hercules'], x: 280, z: 576 } }, nell('Guns are up. Select one, choose a mission, and lead your target. Rounds take ten seconds and more.')] },
    { at: 14, do: [{ spawn: { team: 0, units: ['m1a1', 'rifle', 'redback'], x: 288, z: 470, to: [300, 336] } }, nell('Keep the ammunition carrier beside the guns. They\'ll load twice as fast.')] },
    { at: 45, do: [{ spawn: { team: 1, units: ['huntsman', 'huntsman'], x: 354, z: 92 } }, cmd('Two Molot howitzers setting up on the north road, behind their base line.')] },
    { at: 95, do: [{ strike: { team: 1, id: 'arty', x: 300, z: 344 } }, nell('Incoming on the pit. That\'s their battery. When it fires we can see it, so watch the map.')] },
    { at: 150, do: [{ spawn: { team: 1, units: ['boxer', 'm1a1', 'rifle'], x: 354, z: 150, to: [326, 300] } }, nell('Armour coming down off the ridge toward the pit.')] },
    { goal: 'pit', do: [nell('Pit\'s ours. There\'s a crib room with the kettle still warm. They left in the middle of a cup of tea.'), cmd('Tankers are rolling. Five minutes to fill them.'), { cp: 10 }] },
    { goal: 'battery', do: [cmd('Their guns are quiet. Good shooting.'), nell('It was good shooting. I\'m going to go and stand somewhere else for a minute.'), { cp: 10 }] },
    { at: 230, do: [{ say: ['Pact medic, open channel', 'To whoever is at the pit. I have nine men on the ground east of the water. I ask for a minute.'] }] },
    { at: 239, do: [nell('I can\'t speak for the whole front. I can speak for my rifles. Come and get them.'), { say: ['Pact medic, open channel', 'Thank you. We are the ones without helmets.'] }] },
    { at: 310, do: [{ spawn: { team: 1, units: ['m1a1', 'redback', 'at'], x: 354, z: 150, to: [326, 304] } }, cmd('The minute is over. They told us so themselves, which I\'ve not had before.')] },
    { goal: 'camp', do: [nell('Camp\'s clear. Somebody made all the beds. I don\'t know which side.'), { cp: 8 }] },
    { lost: 1, do: [nell('We\'re off the pit. If the tankers go home dry, so do we.'), { rp: 350 }] },
    { lost: 0, do: [cmd('Workshops are gone. You can still win this, but anything knocked out stays knocked out.')] },
  ],
  outroWin: [
    radio(CMD, 'Water\'s through to the coast road. Six vehicles recovered that we\'d written off this morning. Somebody in recovery wants their name spelt right: it\'s Siobhan.', 'Marlow Ridge, dusk'),
    note('On the back of a shift roster', 'Pinned to the crib room door, unsigned', 'Nine men taken home. One did not live. He asked what the red hills were called and we did not know. If there is a name, please write it here.'),
    note(NELL, 'Below it, the same evening', 'It\'s Marlow Ridge on our map. The people it belongs to had a name for it long before that. I\'ve asked. When I have it, I\'ll come back and put it here.'),
  ],
  outroLose: [
    radio(NELL, 'We\'re out of the pit and heading south on what\'s in the bottles. The Hercules is towing the other Hercules. I\'d laugh, but it dries your mouth out.', 'Track south of Marlow Ridge'),
    note(PRIYA, 'Reply, carried by a freight pilot', 'The pilot says you all look like ghosts, only orange. Drink something. Then write back and tell me you drank something.'),
  ],
};

// ---------------------------------------------------------------------------------------------- 4
const tallowGap: Mission = {
  id: 'c4-tallow-gap', title: 'Tallow Gap', map: 'highcountry', date: '2 May 2036', place: 'Tallow Gap, Victorian high country',
  role: 'air', startRP: 2700, startCP: 12, allies: 2, enemies: 2, owners: [-1, -1, -1], limit: 960,
  intro: [
    brief('Tallow Gap', 'There is one sealed road left between the coast and Tarrawee, and it goes over Tallow Gap. Tonight four thousand people will drive it with their headlights off. The Pact has air defence on the north side and wants the road for itself.'),
    brief('Your task', 'You have helicopters. A Black Hawk puts two squads on a ridge in the time it takes to walk to the first gate. An Apache hunts armour. Neither survives a launcher it hasn\'t noticed, so find the launchers first.'),
    voicemail(PRIYA, 'To Nell, 4:44 am', 'I\'m all right. The basement hums. I\'ve got eleven substations, three linemen and a map with coffee on it. Everybody in those cars tonight is coming here, so I\'m trying to find enough power for a town that\'s about to double. If you see a white Corolla with a kayak on it, that\'s Dad.'),
    radio(NELL, 'First frost this morning. One of the prisoners asked if it was ash. He\'d never seen it. We all stood about looking at a paddock. Then breakfast was over and so was that.', 'Staging area, 6:30 am'),
    note(NELL, 'Field notebook', 'White Corolla. Kayak. Ask every picket to look. Do not put it on the net, it\'s not what the net is for.'),
  ],
  goals: [
    { id: 'middle', kind: 'capture', point: 1, text: 'Take the middle position on the Gap' },
    { id: 'sam', kind: 'destroy', count: 2, unit: 'nasams', text: 'Open the sky: destroy 2 Sokol air defence vehicles' },
    { id: 'road', kind: 'hold', point: 1, seconds: 400, after: 'middle', text: 'Keep the road open while the convoy crosses' },
    { id: 'ridge', kind: 'captureAll', optional: true, text: 'Own all three positions at once' },
  ],
  events: [
    { at: 1, do: [{ spawn: { team: 0, units: ['blackhawk', 'blackhawk'], x: 308, z: 590 } }, { spawn: { team: 0, units: ['rifle', 'rifle', 'at', 'recon'], x: 320, z: 604 } }, nell('Two Black Hawks turning. Right-click one with a squad selected and they\'ll climb in.')] },
    { at: 15, do: [nell('Put us down short of the middle and press U. Behind something, if there is something.')] },
    { at: 50, do: [{ spawn: { team: 1, units: ['nasams', 'nasams'], x: 320, z: 60, to: [320, 200] } }, cmd('Two Sokol launchers moving up from the north. Keep the aircraft low and back until they\'re dealt with.')] },
    { at: 100, do: [nell('Recon can lie up and mark them. Or use the guns. Aircraft last, please. I\'ve met the pilots.')] },
    { at: 150, do: [{ spawn: { team: 1, units: ['rifle', 'bushmaster', 'rifle', 'at'], x: 320, z: 50, to: [320, 310] } }, cmd('Pact infantry on the way up to the Gap.')] },
    { goal: 'sam', do: [cmd('That\'s the last launcher we know about. The sky\'s as open as it gets.'), { cp: 12 }] },
    { goal: 'middle', do: [nell('We\'re on the Gap. I can see the road both ways. First cars are coming, nose to tail, no lights.'), { rp: 400 }, { spawn: { team: 1, units: ['boxer', 'rifle', 'redback'], x: 320, z: 50, to: [320, 306] } }] },
    { at: 235, do: [nell('Their pickets can see the cars as well as we can. Nobody\'s fired on the road yet. Not one round.')] },
    { at: 290, do: [{ spawn: { team: 1, units: ['apache'], x: 320, z: 30, to: [320, 290] } }, cmd('Kestrel gunship inbound. Something with a missile would be useful.')] },
    { at: 345, do: [{ spawn: { team: 1, units: ['m1a1', 'boxer', 'rifle', 'at'], x: 320, z: 50, to: [320, 310] } }, nell('That\'s armour on the climb. They\'ll want to be done before dark, same as us.')] },
    { at: 410, do: [cmd('Picket four reports a white Corolla. Kayak on the roof. One headlight on, driver asked to turn it off.'), nell('Copy. Thank you. That\'s all, thank you.')] },
    { lost: 1, do: [nell('We\'re off the Gap and the cars have stopped. They\'ve got nowhere to turn around. Please hurry.'), { rp: 400 }] },
    { goal: 'ridge', do: [cmd('All three positions are ours. From up there you can see Tarrawee.'), { cp: 12 }] },
  ],
  outroWin: [
    radio(CMD, 'Twelve hundred and six vehicles. One flat tyre. It was changed by about nineteen people.', 'Tallow Gap, last light'),
    note('Interview record, prisoner 0417', 'Meridian Pact private, aged 20', 'Asked why his section did not fire on the road, the prisoner said his corporal had told them it was a street. He said the corporal had been a baker and got up early and was always cold.'),
    voicemail(PRIYA, 'To Nell, 11:20 pm', 'He\'s here. He brought the kayak down the stairs. Into the basement, Nell. He said he wasn\'t leaving it in the street with all these people about. I\'ve got him on a camp bed under the switchboard and he\'s asleep and I\'m going to stand here a bit.'),
  ],
  outroLose: [
    radio(NELL, 'The Gap\'s shut. The ones behind have turned off onto the fire trails with no lights. We\'re going down after them with torches. Tell Tarrawee to leave something on so they can see which way it is.', 'Tallow Gap, night'),
    voicemail(PRIYA, 'To Nell, 3:10 am', 'I turned the showground lights on. All of them. I was told not to and I did. If you can see a glow, that\'s us.'),
  ],
};

// ---------------------------------------------------------------------------------------------- 5
const nightDesk: Mission = {
  id: 'c5-night-desk', title: 'Night Desk', map: 'lastlight', date: '17 August 2036', place: 'Tarrawee, New South Wales',
  role: 'support', startRP: 4200, startCP: 18, allies: 2, enemies: 3, owners: [0, 0, 1], limit: 1620,
  intro: [
    voicemail(PRIYA, 'To Nell, 7:02 pm', 'So this is the one window, and it looks at a wall, and tonight the wall has you on the other side of it. I could hear the trucks. I\'m not going to come out. You\'re not going to come in. But I wanted to say it out loud. Hello.'),
    brief('Tarrawee, 9:00 pm', 'Sixty thousand people are sheltering in a city built for thirty. The Pact holds the Rail Yard and is bringing a division up through it. If the Power Substation falls, the hospital, the pumps and every shelter go dark with it.'),
    brief('Your task', 'Keep the substation and the Town Hall. Garrison the big buildings, keep them repaired, and break up attacks with the guns before they arrive. It will rain. Expect to be tired.'),
    brief('Commanders only', 'Allied command has asked for release of one tactical nuclear weapon against the Rail Yard. It has not been approved. If it is, you will have two minutes. Tell your people what you think they need to know.'),
    radio(NELL, 'I asked who\'s in the rail yard. They said a division. I said, yes, but who. I\'m not being difficult, boss. I teach geography. I know what\'s downwind.', 'Town Hall steps, 9:40 pm'),
  ],
  goals: [
    { id: 'power', kind: 'hold', point: 0, seconds: 210, text: 'Hold the Power Substation for three and a half minutes in all' },
    { id: 'hall', kind: 'hold', point: 1, seconds: 180, text: 'Hold the Town Hall for three minutes in all' },
    { id: 'after', kind: 'survive', seconds: 600, after: 'hall', text: 'Keep everyone clear of the Rail Yard. Live through what comes' },
    { id: 'relight', kind: 'hold', point: 0, seconds: 50, after: 'after', text: 'Hold the substation while Priya restarts it' },
    { id: 'steps', kind: 'hold', point: 1, seconds: 45, after: 'relight', text: 'Keep the Town Hall open for whoever walks in' },
  ],
  events: [
    { at: 1, do: [{ spawn: { team: 0, units: ['rifle', 'at'], x: 208, z: 336 } }, { spawn: { team: 0, units: ['rifle', 'at', 'engineer'], x: 160, z: 392 } }, { spawn: { team: 0, units: ['huntsman', 'hercules'], x: 336, z: 580 } }, nell('Five squads for the substation. Get them inside the flats and the sheds before anything else.')] },
    { at: 18, do: [priya('Substation desk to whoever\'s upstairs. Try not to hit the transformers. They\'re the big grey things that hum.')] },
    { at: 80, do: [{ spawn: { team: 1, units: ['rifle', 'rifle', 'boxer'], x: 208, z: 176, to: [200, 336] } }, nell('Here they come, down the west side. Two squads and a Vargr.')] },
    { at: 150, repeat: 120, until: 400, do: [{ spawn: { team: 1, units: ['rifle', 'm113'], x: 320, z: 160, to: [310, 290] } }] },
    { at: 190, do: [{ spawn: { team: 1, units: ['m1a1', 'rifle', 'rifle'], x: 96, z: 176, to: [132, 290] } }, { rp: 700 }, nell('Tank on the western road, making for the substation. Stop it at the corner if you can.')] },
    { at: 280, do: [priya('Hospital\'s on generators so I can keep the pumps up. If you see a street go dark, that\'s me, not them.'), { cp: 12 }, { rp: 300 }] },
    { at: 405, do: [cmd('All stations. Release has been approved. Target is the Rail Yard. Start moving people west now.'), nell('Copy. I heard it. Everyone off the east side. Not in a minute. Now.')] },
    { at: 450, do: [cmd('Anything within three blocks of the Rail Yard will not be there afterwards. That includes ours.'), priya('I\'m going to take the whole city off before it lands. What isn\'t live can\'t burn out.')] },
    { at: 486, do: [{ lights: false }, priya('Everything\'s off. Sixty thousand people in the dark, and they\'ve gone so quiet. Nell, get inside.')] },
    { at: 500, do: [{ strike: { team: 0, id: 'nuke', x: 496, z: 318 } }, cmd('Weapon away. Twenty-two seconds. Get down and face away.')] },
    { at: 536, do: [nell('Call in. Anybody. Just say your name, I don\'t need the rest.')] },
    { at: 556, do: [{ say: ['Pact medic, open channel', 'There are people alive at the rail yard. They cannot see. Some are walking south. Please do not shoot them.'] }] },
    { at: 566, do: [nell('This is Hallam. Walk toward the Town Hall. We\'ll have water and blankets. Nobody here will fire.'), { cp: 10 }, { rp: 1400 }] },
    { goal: 'after', do: [{ spawn: { team: 1, units: ['boxer', 'rifle'], x: 208, z: 176, to: [200, 336] } }, nell('Some of them haven\'t heard, or have heard and don\'t care. They\'re still coming for the substation.'), priya('I need one more minute. I\'m bringing it up a street at a time.')] },
    { goal: 'relight', do: [{ lights: true }, priya('Hospital. Pumps. Showground. There. There you are.'), nell('We can see them now. There\'s a line of them from here to the yard, holding each other\'s sleeves.'), { spawn: { team: 0, units: ['rifle', 'at', 'huntsman'], x: 336, z: 580 } }, { rp: 500 }] },
    { lost: 1, do: [nell('Town Hall\'s gone. There are families in the cellar. Get us back in there, carefully.'), { rp: 400 }] },
  ],
  outroWin: [
    radio(CMD, 'The Pact has asked for terms in the north. They are using the word "pause". The rail yard will be fenced for some decades.', 'Tarrawee, 5:30 am'),
    note(NELL, 'Field notebook, no date', 'Four hundred and twelve came up the hall steps. I counted, because I count kids onto buses and it\'s what my head does. We\'d been told a division. Some asked where they were. I had a map. I showed them. Tarrawee. You are here.'),
    voicemail(PRIYA, 'To Nell, 6:15 am', 'I know it was ours. I know they\'ll say it was the arithmetic. I do arithmetic all night, and I\'m telling you I can\'t make it come out. I\'m coming upstairs now. I don\'t care about the rule. Which side of the wall are you?'),
  ],
  outroLose: [
    radio(NELL, 'They\'ve got the substation. The desk went off the air at ten to. I\'m told the staff were walked out with their hands up, all of them. I\'m told all of them. I\'m going to need somebody to tell me that again.', 'Tarrawee, south side'),
    voicemail(PRIYA, 'Not delivered', 'They\'re on the stairs. They knocked. That\'s a strange thing to do, isn\'t it? I\'ve turned everything off neatly. Somebody\'s only got to turn it on.'),
  ],
};

// ---------------------------------------------------------------------------------------------- 6
const porchLight: Mission = {
  id: 'c6-porch-light', title: 'Porch Light', map: 'outereast', date: '12 October 2036', place: 'Carrow Vale, outer Melbourne',
  role: 'infantry', startRP: 3000, startCP: 16, allies: 3, enemies: 3, owners: [1, 1, 1], limit: 1100,
  intro: [
    brief('Carrow Vale, 5:45 am', 'The terms hold in the north. They do not hold here. A Pact rearguard is dug in at Carrow Vale and will not talk, and while it stays the eastern grid stays off. A quarter of Melbourne has been in the dark for a year less two days.'),
    brief('Your task', 'Take all three points: the oval, the shops and the estate. Then keep the estate, because the substation behind it is what everybody is waiting for. You have everything we have left. Use all of it, and bring it home.'),
    voicemail(NELL, 'To Priya, 4:10 am', 'They gave me the fire plan to check, because I know the ground. Our guns, our street. I looked at it for a while. It\'s a good plan. I moved one line forty metres so it misses the school, and that puts it across our side of Banksia Court. So that was me. I wanted to be the one to tell you.'),
    voicemail(PRIYA, 'To Nell, 4:31 am', 'You were right about the school. I\'m with the line crew, behind you, in a truck with a cherry picker and a man named Dougal who eats eggs. When you\'ve got the estate, I\'m coming through to switch it on myself. Don\'t argue. It\'s my grid. Leave me a road.'),
  ],
  goals: [
    { id: 'estate', kind: 'capture', point: 2, text: 'Take the Industrial Estate' },
    { id: 'home', kind: 'captureAll', text: 'Own the oval, the shops and the estate at the same time' },
    { id: 'crew', kind: 'hold', point: 2, seconds: 120, after: 'home', text: 'Hold the estate while Priya\'s crew reaches the substation' },
    { id: 'light', kind: 'hold', point: 1, seconds: 45, after: 'crew', text: 'Hold the Shopping Strip until everyone has seen it' },
    { id: 'guns', kind: 'destroy', count: 2, unit: 'huntsman', optional: true, text: 'Destroy the 2 howitzers shelling the south road' },
  ],
  events: [
    { at: 1, do: [{ lights: false }, { weather: 'smoke' }, { strike: { team: 0, id: 'heavyarty', x: 372, z: 214 } }, { strike: { team: 0, id: 'carpet', x: 470, z: 212, x2: 290, z2: 216 } }, nell('That\'s our guns on the north road. The low roofs behind the church are Banksia Court.')] },
    { at: 3, do: [{ spawn: { team: 1, units: ['rifle', 'at'], x: 474, z: 312 } }, { spawn: { team: 1, units: ['rifle', 'at', 'boxer'], x: 536, z: 328 } }, { spawn: { team: 1, units: ['rifle', 'at'], x: 280, z: 320 } }, { spawn: { team: 1, units: ['rifle', 'at'], x: 360, z: 320 } }, { spawn: { team: 1, units: ['rifle', 'recon'], x: 156, z: 308 } }] },
    { at: 9, do: [{ strike: { team: 0, id: 'heavyarty', x: 500, z: 290 } }, { spawn: { team: 0, units: ['rifle', 'rifle', 'at', 'engineer'], x: 320, z: 426, chute: true } }] },
    { at: 20, do: [nell('All right. It\'s done, and there\'s nothing there to be careful of now. Let\'s go.')] },
    { at: 40, do: [{ spawn: { team: 0, units: ['abrams', 'redback'], x: 326, z: 566, to: [440, 426] } }, { spawn: { team: 1, units: ['huntsman', 'huntsman'], x: 316, z: 78 } }, nell('Same drill as a year ago. Two ends to the strip. The lanes still go where they go.')] },
    { at: 130, do: [{ spawn: { team: 1, units: ['rifle', 'rifle', 'at'], x: 320, z: 214, to: [320, 304] } }, cmd('Counter-attack forming at the north crossroads.')] },
    { captured: 0, do: [nell('Oval\'s ours. Someone\'s been mowing it. All that time, someone\'s been mowing it.'), { cp: 8 }] },
    { captured: 1, do: [nell('We\'re in the bakery. The oven\'s clean. Someone\'s kept a tally on the wall, loaves by the day. Months of it.'), { cp: 8 }] },
    { goal: 'estate', do: [cmd('Estate is ours. Line crew is moving up to the start point.'), { rp: 400 }, { spawn: { team: 1, units: ['m1a1', 'boxer', 'rifle'], x: 520, z: 214, to: [506, 300] } }] },
    { at: 340, do: [{ spawn: { team: 1, units: ['abrams', 'redback', 'rifle', 'rifle'], x: 440, z: 214, to: [470, 306] } }, cmd('Armour on the north road, coming at the estate. That should be most of what they have.')] },
    { at: 450, do: [{ say: ['Pact officer, open channel', 'My men ask if it is true about the north. I have told them I do not know. I would like to know.'] }, nell('It\'s true. They stopped nine days ago. They\'re being fed. I\'ve seen it. You could stop now.')] },
    { goal: 'home', do: [priya('We\'re through your picket. Dougal says good morning. Give me two minutes with this thing.'), { spawn: { team: 1, units: ['rifle', 'm113', 'rifle'], x: 560, z: 222, to: [528, 306] } }] },
    { goal: 'crew', do: [{ lights: true }, priya('Closing the eastern feeder. Carrow Vale, twelve oh six. That\'s on. That\'s on, Nell.'), nell('There\'s a streetlight. Middle of the day and there\'s a streetlight. Everybody\'s stopped to look at it.')] },
    { lost: 2, do: [priya('We\'re reversing. It\'s all right, take your time. Dougal\'s having another egg.'), { rp: 400 }] },
    { goal: 'guns', do: [cmd('South road\'s clear of shelling. The first families are asking when they can come up it.'), { cp: 12 }] },
    { at: 900, do: [cmd('Fuel and ammunition are nearly done. If it\'s going to be today, it\'s going to be soon.')] },
  ],
  outroWin: [
    radio('Pact officer, open channel', 'We are coming out by the church, with our hands empty. There are sixty-three of us. Please tell your people. Some of mine are very young.', 'Carrow Vale, 1:20 pm'),
    note(NELL, 'Field notebook, last page', 'Number 14. Front rooms gone, roof gone, kitchen still there with the kettle on the bench. Con\'s lemon tree is black down one side and has fruit on the other. The key was where she said.'),
    note(TACE, 'Under the kettle, 14 Banksia Court', 'The house was open. We slept here four nights, eleven men. I watered what was in pots. One of us broke the window and I am sorry for it. The first night there was a light by the front door, until midnight, and we were glad of it, coming up the street.'),
    radio(NELL, 'I looked him up on the exchange list. Tace, O. He was at Tarrawee, at the yard. He\'s in the burns ward at the hospital there. He can\'t see, but he can talk. I\'m going up on Thursday. I thought I\'d take a loaf of something and have him tell me what\'s wrong with it.', 'Banksia Court, late afternoon'),
    note(PRIYA, 'Written on the back of a switching order', 'For the file: porch, 14 Banksia Court. No porch roof, no front wall. Fitting intact, one wire loose. Replaced globe from own pocket. Tested 6:41 pm. Working. N. said leave it on, so we left it on.'),
  ],
  outroLose: [
    radio(NELL, 'We got as far as the roundabout. I could see the end of our street. We\'ll have to go back and do it another day, and I\'ll have to say that to people who were already packing the car.', 'South road, evening'),
    voicemail(PRIYA, 'To Nell, 8:00 pm', 'The crew\'s fine. Dougal\'s fine. I\'ve still got the globe in my pocket. It\'ll keep.'),
  ],
};

export const CAMPAIGN: Mission[] = [banksiaCourt, kettleSiding, shiftChange, tallowGap, nightDesk, porchLight];
