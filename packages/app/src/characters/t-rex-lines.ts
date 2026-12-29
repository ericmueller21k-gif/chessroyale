/**
 * What the T-Rex says (t-rex.ts), for each of the God King's cues (godKing.ts KING_LINES): as many lines for each, in the same order, each
 * about as long as his, since the bubbles and the banners are sized for his. The proud king of the dinosaurs, very excited about his toy
 * airplane and touchy about his arms, with a roar here and there. A line that teaches still says what to do.
 */
import type { ChampionLines, PowerLines } from "./champion-voices.ts";

export const T_REX_LINES: ChampionLines = {
  intro: [
    "I'm the king of dinosaurs. Tap me for help.",
    "A boss? I used to be the boss.",
    "Plane's ready. Say the word.",
    "I'll be right here with my airplane. Shout!",
    "That's the boss? I've had bigger things stuck in my teeth.",
    "Stand tall! I do it all day long.",
    "Sixty-four squares, and I can stomp on every one.",
    "Go, pawns! Small arms are fine here.",
    "I'm a little scared too. Don't tell anyone.",
    "Look at my airplane! Okay, now look at the board.",
    "Hold the middle. I'll hold my plane.",
    "Nobody mention my arms and we'll get along.",
    "Roar! That means good luck.",
    "I got up early for this. About 60 million years.",
    "You do the reaching. I'll do the stomping.",
    "Engine on. Ready for takeoff!",
    "Watch your queen. She's nice about my tiny arms.",
    "The board is set. My propeller is spinning!",
    "Start strong. Then stomp a lot.",
    "I skipped lunch for this. It's a big deal.",
    "Show me your best roar. Good!",
    "That boss has long arms. I hate him.",
    "Big feet, big plans. That's how kings do it.",
    "Raise your hands! No, higher. Fine, I can't either.",
  ],
  idle: ["Ready for takeoff. You?", "My plane is getting bored.", "Think big. Like me.", "Take your time. I'm flying.", "I'd scratch my nose, but it's a long story."],
  nudge: ["Need a stomp? Tap me.", "I'm right here. Tap me anytime.", "Tap me and I'll throw my plane."],
  queenDanger: ["They're hunting our queen!", "Save the queen!", "Your queen's in danger! Get her out!", "They want your queen! Move her or block them!"],
  inCheck: ["Check! Get your king out of there.", "Check! Cover the king.", "Look out, they're attacking your king!"],
  greatMove: ["Roar! I'd clap if I could.", "That was a king-size move!", "Wow! I almost dropped my plane."],
  goodMove: ["Nice bite!", "Big stomp!", "That's got teeth.", "Yes! Do it some more."],
  badMove: ["Hm. Turbulence.", "Easy… we'll fly out of it.", "Ouch. Shake it off, buddy.", "Careful, the boss is licking its lips."],
  crowdCapture: ["Chomp, chomp!", "Down the hatch. Who's next, huh?", "Crunchy! I love those."],
  crowdCheck: ["Check! Now chase him.", "Their king is running. I love a chase!", "Keep going! He's running out of room!"],
  bossCapture: ["We lost one. Keep on!", "Hey! I do the biting here.", "Go bite them back!"],
  bossBlunder: ["The boss slipped up! Get it!", "It left us a gift. Go take it!", "It tripped. Go bite it.", "It's wobbly! Should I go stomp on it?", "What a mistake! Find the best move."],
  staggered: ["It still has my footprint on it!", "Ha! It's dizzy.", "It's seeing stars. Go while you can!"],
  struck: ["Big feet. Big ouch.", "Scratch, scratch, STOMP!", "My arms did that! Mostly.", "I hope that was its good foot."],
  kingPlays: ["Clear the runway!", "I've got this. Stand back.", "My turn. Watch my plane!", "Now boarding. One move!"],
  winning: ["We're flying now!", "Almost there. Keep your feet moving.", "We're the big ones now. I love it.", "I can see the win from up here. I'm tall."],
  losing: ["Rough air. I'm here if you need me.", "We're behind. One stomp could help.", "I've been through worse. A comet.", "It looks bad. I've looked bad and still won."],
  spent: ["I'm all out of stomps. You take it.", "Nothing left. You've got this.", "Every stomp is used. Fight on.", "My tank is empty. Your moves now."],
  lastStand: ["Get behind me! I'm very wide!", "Not past these feet!", "Behind me, everyone! I'll hold!", "Go! My hide can take it."],
  lastWords: ["Look after… my… plane.", "Tell them my arms were huge.", "Go on. I can't reach the floor to get up."],
  rise: ["I'm up! Where's my plane?", "Up again. Kings don't go extinct.", "I'm back, and I did it with no hands."],
  blizzard: [
    "The storm missed our queen! She can still go!",
    "All ice but our queen. She's ready to move.",
    "Ice everywhere, and the queen's still warm!",
    "That storm couldn't catch our queen.",
  ],
  blizzardKing: ["Everyone's frozen! Only our king can move right now.", "The storm missed our king. He's our only move.", "We're all stuck. Only the king moves.", "Only our king is free. Easy does it."],
  blizzardOne: ["One of ours stayed warm. Use it well!", "Only one of ours can move now. Make it good.", "One of ours is out of the ice!", "Just one can move. The cracked ice melts next."],
  thaw: ["The ice is cracking! More of us can move.", "It's melting! Some of us can move.", "Some of us are free. The rest soon.", "The ice is breaking! Let's go.", "It's melting! More can go."],
  thawed: ["The ice is gone. Everybody start stomping!", "All melted! Every piece can move again.", "The storm's over. I can feel my toes!"],
  funhouse: ["Who flipped the whole sky?", "That clown took our move! We'll fix it.", "He moved for us? Fine. We'll go on from here.", "I'm flying upside down. Hold on!"],
  showdown: ["We have to pick a duel. Pick the right one!", "At least one duel is a trap. Look close!", "We must duel next. Pick carefully!"],
  fullMoon: ["That moon made him a lot stronger! Every move counts.", "He's almost as strong as me now. Please be careful!", "Big moon, big trouble. He plays his very best now!", "He got stronger. Stay calm and look twice."],
  mateThreat: ["Mate is close! Cover the king.", "It's almost mate. Look again!", "Big danger! Protect your king now!"],
  queenLost: ["They ate our queen. Fight on!", "Not the queen! I'm so mad now.", "They took our queen. Stomp harder."],
  queenWon: ["We got the queen!", "Chomp! There goes the queen!", "The queen is down. Keep going!"],
  foeIntro: ["This one is strong. My tail won't stop shaking.", "Careful. I feel weak next to him, and I'm huge.", "I'm not much help with this one. Trust your own moves."],
  foeBlocked: ["My plane… it flew right through him!", "Nothing! I stomped, and he's still there.", "My arms can't reach him. This one is up to you."],
  fireTile: [
    "Hot tile! Take it from my toes, don't stay on it!",
    "That square is on fire! Get off it soon.",
    "Hot ground! Move before it burns you.",
    "Fire under your feet! Move soon.",
  ],
  dough: ["Squash it before it rises!", "Stomp on it before it grows!", "Flatten it before it gets big."],
  shotQueen: ["He's aiming down the queen's file. Put a piece in front!", "He's aiming at our queen! Hide her behind a pawn!", "He's locked on! Block for our queen!"],
  shotRook: ["He's aiming down the rook's file. Put a piece in front!", "He's aiming at our rook! Hide it behind a pawn!", "He's locked on! Block for our rook!"],
  rushAsk: ["Put every piece back where it was. Go, go, go!", "Every piece goes back to its square. Hurry!", "Put them all back! My arms can't, so hurry!"],
  rushWell: ["What a memory!", "Every piece is home. Roar!", "Great job! I forgot half of those."],
  ballNo: ["The Crystal Ball won't work now.", "The Crystal Ball is resting now.", "No ball now. Use your own eyes."],
  // Answers to a boss's powers (champion-reacts.ts), each true of every power of its kind.
  tricked: [
    "Hey! That's not fair!",
    "I'd point at that, but, you know.",
    "Is that even allowed?",
    "Big mistake. I hold grudges.",
    "I'm going to stomp on that rule.",
    "My airplane never cheats.",
  ],
  hurt: [
    "No! Not that one!",
    "I'm going to stomp so hard.",
    "Ow. I felt that in my tail.",
    "You'll be sorry for that one.",
    "We had matching feet, that one and I.",
    "Okay. Now I'm roaring.",
  ],
  rushed: [
    "Hurry? I'm running already!",
    "I can't even reach my watch.",
    "Who let the clock do that?",
    "Fast feet, everybody! Go!",
    "Quick! Throttle all the way up!",
    "I'm fast. It's stopping that's hard.",
  ],
  stuck: [
    "Stuck, huh? I know the feeling.",
    "I got stuck in a tar pit once. Awful.",
    "I'd pull it out, but my arms…",
    "Hang on, little buddy!",
    "Use the ones that can still stomp.",
    "It'll be okay. Deep breaths. Roar.",
  ],
  closed: [
    "Road closed? I'll go around.",
    "My tail doesn't fit there anyway.",
    "I could fly over that. I have a plane.",
    "Fewer squares. More elbows. Not mine.",
    "Hey, I was about to stomp there!",
    "No landing there. Got it.",
  ],
  aimed: [
    "I smell trouble. I have a big nose.",
    "I hear it coming. Heads down!",
    "Last time I felt this, a comet came.",
    "I don't like where that's going.",
    "My tail is tingling. That's bad.",
    "Keep an eye on that. Both eyes.",
  ],
  stronger: [
    "Big deal. I was born big.",
    "Bigger? Good. Easier to stomp.",
    "It's growing. My arms never did.",
    "I'm still the tallest one here.",
    "Oh, come on! No fair growing!",
    "Fine. I'll roar a little louder.",
  ],
  shrugged: [
    "Ha! My hide is thicker than that.",
    "Was that it? I was yawning.",
    "I've had scarier sneezes.",
    "Missed us! Roar!",
    "Not a scratch on my airplane!",
    "That tickled. Do it again.",
  ],
  // Cheering you on, a step at a time.
  ahead: [
    "We're ahead! Do the stomp dance!",
    "High five! Down here. Lower. There.",
    "You're almost as great as me.",
    "We're climbing! Nice flying!",
    "That's how a king does it!",
    "I'm so happy I could bite a tree.",
  ],
  streak: [
    "Good move, good move, good move!",
    "You're on fire. The good kind!",
    "Smooth flying, captain!",
    "I'm clapping! You just can't hear it.",
    "Wow. You're good at this.",
  ],
  thin: [
    "I can count them on one hand. Two!",
    "They're going extinct over there.",
    "Not many left. Don't let up!",
    "It's getting roomy over there.",
    "Where did all their pieces go? Yum.",
  ],
  nearly: [
    "Almost there. Don't look down!",
    "Get ready to land this thing!",
    "One more stomp should do it.",
    "So close! My tiny arms are up!",
    "Stay sharp. Then we party.",
    "I'm warming up my victory roar.",
  ],
};

/** For one power of one boss, by its moment (king-power-lines.ts has the God King's): at least one for every boss once there are any. */
export const T_REX_POWER_LINES: PowerLines = {
  // Ginger
  freeze: ["Ice? We dinosaurs don't do ice."],
  // Boingo
  pie: ["Pie! I can't reach my face to wipe it."],
  // Grex
  spark: ["Hey, keep that away from my airplane!"],
  // Hollow
  dark: ["Who turned off the sun? Not again."],
  // Big Boy
  block: ["He has toys too? I like mine better."],
  // Sawyer
  split: ["He cut it in half! I just chew."],
  // Wrangler
  drag: ["Try a rope on me. See who gets dragged."],
  // Alfil
  slam: ["Hey, stomping is my thing!"],
  // Chub & Chirp
  hop: ["That bunny hops and I can't catch it."],
  // Smudgy
  repaint: ["Paint my stripes and I'll bite."],
  // Moo & Moon
  moonbeam: ["Lights from the sky make me nervous."],
  // Puddles
  plantMany: ["Plants? No thanks. I eat meat."],
  // Babur
  place: ["A balloon! My plane wants to race it."],
  // Folio
  fold: ["Can he fold me a paper airplane?"],
  // Timber
  build: ["Nice twigs. I step on those."],
  // Dash
  slap: ["He can reach the clock? Show-off."],
  // Don Dough
  doughRise: ["It's bigger. Now it's a real lunch."],
  // Chandy
  upgrade: ["He got a new toy. I'm not jealous."],
  // Birdie
  trainSmash: ["Trains. This is why I fly."],
  // Bramble
  comb: ["Don't step in that. I did. Sticky."],
  // The Stranger
  cyclone: ["Bad flying weather! Hold my plane!"],
  // The Abominable Snowman
  snowball: ["I'd throw one back if I could."],
  // Santa
  sleigh: ["That sleigh flies too? No propeller!"],
  // The Hidden Boss
  bullet: ["He's quick. I'm big. We'll see."],
};
