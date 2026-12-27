// The senior NCO's recordings, written by voices/nco.py. Side 0 is the Australian (Rusty), side 1 the Pact's (Celestine).
import type { VoiceLine } from './voice';
const F = import.meta.glob('./nco/*.mp3', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;
const v = (text: string, f: string): VoiceLine => ({ text, clip: F['./nco/' + f + '.mp3'] });
export const NCO: Record<number, Record<string, VoiceLine[]>> = {
  0: {
    'start': [v('We\'re not here to fuck spiders. Let\'s go!', 'aus-start-1'), v('Come on, mate. Chop chop!', 'aus-start-2'), v('Righto. Home by smoko.', 'aus-start-3'), v('Look sharp. They\'ve ironed their socks for this.', 'aus-start-4')],
    'lost': [v('Ah, get fucked!', 'aus-lost-1'), v('Well, that\'s buggered.', 'aus-lost-2'), v('I signed for that, you know.', 'aus-lost-3'), v('That was one of the good ones.', 'aus-lost-4'), v('There goes the deposit.', 'aus-lost-5')],
    'kill': [v('Yeah, nah, you drongo!', 'aus-kill-1'), v('Can\'t park there, mate.', 'aus-kill-2'), v('Tell him he\'s dreaming.', 'aus-kill-3'), v('Sit down, sunshine.', 'aus-kill-4'), v('Have a lie down, ya goose.', 'aus-kill-5')],
    'bigkill': [v('Straight to the pool room!', 'aus-bigkill-1'), v('Ooh, that one had heated seats.', 'aus-bigkill-2'), v('How\'s the serenity?', 'aus-bigkill-3'), v('Someone\'s not getting their bond back.', 'aus-bigkill-4')],
    'praise': [v('Nice one, mate.', 'aus-praise-1'), v('That\'s bloody good work, that.', 'aus-praise-2'), v('You\'ll do me, mate.', 'aus-praise-3'), v('Proud of you. Don\'t make it weird.', 'aus-praise-4')],
    'slaughter': [v('On ya, champ.', 'aus-slaughter-1'), v('Have you tried not doing that?', 'aus-slaughter-2'), v('Ripper plan. Who\'s left?', 'aus-slaughter-3'), v('We\'re running out of mates, mate.', 'aus-slaughter-4')],
    'strike': [v('Knock knock, dickheads.', 'aus-strike-1'), v('Special delivery. No signature required.', 'aus-strike-2'), v('That\'ll wake the neighbours.', 'aus-strike-3'), v('Hope they weren\'t attached to that.', 'aus-strike-4')],
    'hurry': [v('You right there, mate?', 'aus-hurry-1'), v('Take your time. It\'s only a war.', 'aus-hurry-2'), v('I\'ve seen council crews move quicker.', 'aus-hurry-3'), v('Did you nod off, boss?', 'aus-hurry-4')],
    'winning': [v('We\'re up. Nobody do anything stupid.', 'aus-winning-1'), v('They\'re packing the good cutlery.', 'aus-winning-2'), v('Keep this up and I\'ll shout.', 'aus-winning-3')],
    'losing': [v('Bit of a shit sandwich, this.', 'aus-losing-1'), v('We\'ve come back from worse. Not often.', 'aus-losing-2'), v('Not ideal, is it? Fingers out, let\'s go.', 'aus-losing-3')],
    'victory': [v('Told \'em we weren\'t here to fuck spiders.', 'aus-victory-1'), v('That\'s a win. I\'m not crying, it\'s the dust.', 'aus-victory-2'), v('Beers are on me. One each. I\'m not made of money.', 'aus-victory-3')],
    'defeat': [v('Well, that was shithouse. Proud of you, but.', 'aus-defeat-1'), v('We got done, mate. Chin up. I\'ll drive.', 'aus-defeat-2'), v('Righto. Nobody tell my mum.', 'aus-defeat-3')],
  },
  1: {
    'start': [v('Gloves on. Chins up. Do begin.', 'pact-start-1'), v('Do try to win before luncheon.', 'pact-start-2'), v('Formation, please. This is not a barbecue.', 'pact-start-3')],
    'lost': [v('You\'re putting our country club membership at risk!', 'pact-lost-1'), v('That was on loan!', 'pact-lost-2'), v('Not the good one!', 'pact-lost-3'), v('I shall be writing to someone.', 'pact-lost-4')],
    'kill': [v('Peasants.', 'pact-kill-1'), v('Back where you belong. In the dirt.', 'pact-kill-2'), v('Members only, darling.', 'pact-kill-3'), v('Dress code.', 'pact-kill-4')],
    'bigkill': [v('Oh dear. Was that their only one?', 'pact-bigkill-1'), v('Do send them the bill.', 'pact-bigkill-2'), v('And they\'d only just paid it off.', 'pact-bigkill-3'), v('Put it out with the bins.', 'pact-bigkill-4')],
    'praise': [v('By the book.', 'pact-praise-1'), v('Adequate. Don\'t let it go to your head.', 'pact-praise-2'), v('I may learn your name.', 'pact-praise-3'), v('Somebody fetch this one a sherry.', 'pact-praise-4')],
    'slaughter': [v('Shall I fetch you a smaller war?', 'pact-slaughter-1'), v('Are you doing this on purpose?', 'pact-slaughter-2'), v('I\'ve seen better discipline at a buffet.', 'pact-slaughter-3'), v('One does hate to run out of staff.', 'pact-slaughter-4')],
    'strike': [v('Fore!', 'pact-strike-1'), v('Compliments of the committee.', 'pact-strike-2'), v('Mind the roses!', 'pact-strike-3'), v('There goes the neighbourhood.', 'pact-strike-4')],
    'hurry': [v('Are we waiting for the wine list?', 'pact-hurry-1'), v('My tea has gone cold, Commander.', 'pact-hurry-2'), v('Do something. Anything. Tastefully.', 'pact-hurry-3')],
    'winning': [v('Well, naturally. Look at us.', 'pact-winning-1'), v('Chill the good champagne.', 'pact-winning-2'), v('Do stop smiling. It\'s common.', 'pact-winning-3')],
    'losing': [v('If you don\'t win, don\'t think you\'ll be invited back to Kooyong.', 'pact-losing-1'), v('People are looking, Commander.', 'pact-losing-2'), v('We are losing to people in shorts!', 'pact-losing-3'), v('This is not going in the newsletter.', 'pact-losing-4')],
    'victory': [v('Victory. Have something engraved.', 'pact-victory-1'), v('Splendid. You may use the front entrance.', 'pact-victory-2'), v('The land is ours. It wants a tennis court.', 'pact-victory-3')],
    'defeat': [v('Beaten. By people who own eskies.', 'pact-defeat-1'), v('Hand in your blazer.', 'pact-defeat-2'), v('At dinner, we shall call it a draw.', 'pact-defeat-3')],
  },
};
