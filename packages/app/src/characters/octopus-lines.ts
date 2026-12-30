/**
 * What the Octopus says (octopus.ts), for each of the God King's cues (godKing.ts KING_LINES): as many lines for each, in the same order,
 * each about as long as his, since the bubbles and the banners are sized for his. A cheerful sailor who loves his drill and can't say why.
 * A line that teaches still says what to do.
 */
import type { ChampionLines, PowerLines } from "./champion-voices.ts";

export const OCTOPUS_LINES: ChampionLines = {
  intro: [
    "Ahoy! I brought a drill. Tap me for help.",
    "A boss? I've sailed past bigger.",
    "Drill's oiled. Say the word.",
    "I'll be right here, matey. Holler if it leaks.",
    "Why the drill? I don't know. I just love it so much.",
    "Stand tall! I've got the legs for it.",
    "Sixty-four squares, and I'd like to drill them all.",
    "Pawns ahoy! Small crews win big.",
    "First trip? Me too. Grab an arm, any arm.",
    "Say hello to my drill. She's a little loud.",
    "Hold the middle, and hold on tight.",
    "Nobody ever asked me why I have a drill.",
    "Hats on, crew! We're off.",
    "Fair winds, flat board, full tank. Let's go!",
    "You pick the moves. I'll make the noise.",
    "Anchor's up. Drill's on. Ahoy!",
    "Watch your queen. She's the captain, you know.",
    "The board is set. My drill is humming.",
    "A good start is a good breeze.",
    "I polished my drill all night for this.",
    "Show me how a captain does it.",
    "That boss is on our ship. Toss it.",
    "Eight arms, one drill. The math works for me.",
    "Raise the flag! I can raise four at one time.",
  ],
  idle: ["Ready when you are, matey.", "My drill's getting sleepy.", "Think deep. Sea deep.", "Take your time. I'll polish.", "I've been in this spot before. It was wetter."],
  nudge: ["Need a drill? Tap me.", "I'm right here. Tap me anytime.", "Tap me and I'll start her up."],
  queenDanger: ["Our queen's in rough water!", "Save the queen!", "Your queen's in danger! Sail her out!", "They're after your queen! Move her or block them!"],
  inCheck: ["Check! Get your king out of there.", "Check! Cover the king.", "Look out, they're firing at your king!"],
  greatMove: ["Eight thumbs up! If I had any.", "That was a captain's move!", "Wow! My hat almost flew off."],
  goodMove: ["Smooth sailing!", "Aye, nice one!", "Right on course.", "More like that, matey."],
  badMove: ["Hm. Small leak.", "Easy… we'll patch it up.", "Ouch. I have tape for that.", "Careful, I see fins in the water."],
  crowdCapture: ["Man overboard!", "One more for the net. Who's next?", "Got one! Haul it in!"],
  crowdCheck: ["Check! Now chase him.", "Their king is sailing off. After him!", "Keep going! He's running out of sea!"],
  bossCapture: ["We lost one. Sail on!", "Hey! That was my crew.", "Go get them back!"],
  bossBlunder: ["The boss slipped! Grab it!", "A gift on the tide. Go take it!", "It tripped on a rope. Go!", "It's wobbly! Want me to go drill it?", "What a mistake! Find the best move."],
  staggered: ["It's still buzzing from my drill!", "Ha! It's seasick.", "It's seeing starfish. Go, quick!"],
  struck: ["Did that tickle?", "Brrrap! Oh, I love her.", "That's what a drill is for!", "Sorry about the hole."],
  kingPlays: ["Coming through!", "I'll drill this one in.", "My turn. Hats off, please!", "Watch your toes. One move!"],
  winning: ["The wind's with us!", "Land ahoy! Keep her steady, though.", "We're ahead, crew. Hold the wheel.", "I can see the harbor. It has a snack bar."],
  losing: ["Rough seas. I'm here if you need me.", "We're behind. One good drill might help.", "I've been in worse storms. Dry off.", "We're wet, not sunk. Keep on rowing, crew."],
  spent: ["My drill's out of gas. Over to you.", "Nothing left. I believe in you.", "She's all out of buzz. Fight on.", "The tank is empty. Your moves now."],
  lastStand: ["Get behind my ink! Hurry up!", "Not this ship, pal!", "Behind me! I've got eight arms!", "Go! I'll hold on by my arms."],
  lastWords: ["Look after… my… drill.", "Tell my drill it was a good ride.", "Go on, crew. I'm just a bit tangled."],
  rise: ["I'm up! Where's my hat?", "Up again. I untied seven knots.", "I'm back! And look, so is my drill."],
  blizzard: [
    "The storm missed our queen! She can still go!",
    "All ice but our queen. She's ready to move.",
    "Icebergs everywhere, and the queen's afloat!",
    "That storm couldn't catch our queen.",
  ],
  blizzardKing: ["Everyone's frozen! Only our king can move right now.", "The storm missed our king. He's our only move.", "We're iced in. Only the king moves.", "Only our king is free. Easy does it."],
  blizzardOne: ["One of ours stayed warm. Use it well!", "Only one of ours can move now. Make it good.", "One of ours is out of the ice!", "Just one can move. The cracked ice melts next."],
  thaw: ["The ice is cracking! More of us can move.", "It's melting! Some of us can move.", "Some of us are free. The rest soon.", "Ice is breaking! More can move.", "Melting! More can move."],
  thawed: ["The ice is gone. All hands on deck!", "All melted! Every piece can move again.", "The storm's over. I can feel my arms!"],
  funhouse: ["Are we upside down? I am.", "That clown took our move! We'll fix it.", "He moved for us? Fine. We'll sail on from here.", "Hang on to something! Hat too!"],
  showdown: ["We have to pick a duel. Pick the right one!", "At least one duel is a trap. Look close!", "We must duel next. Pick carefully!"],
  fullMoon: ["Big moon, big tide. He's a lot stronger, so take care!", "He got much stronger. He's close to my level! Careful!", "That moon woke him up. He plays his very best now!", "He got stronger. Stay calm and look twice."],
  mateThreat: ["Mate is close! Cover the king.", "It's almost mate. Look again!", "Rocks ahead! Protect your king now!"],
  queenLost: ["Our queen's overboard. Row on!", "Not the captain! Fight for her.", "They took our queen. Hold on, crew."],
  queenWon: ["We got the queen!", "Splash! There goes the queen!", "Their queen is sunk. Keep going!"],
  foeIntro: ["This one is strong. I inked a little. Sorry.", "Careful. He's too strong. My arms went weak, all of them.", "I'm not much help with this one. Trust your own moves."],
  foeBlocked: ["My drill… nothing! Not even a scratch!", "Nothing! She buzzed, and he's still there.", "My drill won't work on him. He's all yours, captain."],
  fireTile: [
    "Hot tile! I'm a sea creature. Don't stay on it!",
    "That square is on fire! Get off it soon.",
    "Hot ground, crew! Move before it burns.",
    "Fire under your feet! Move soon.",
  ],
  dough: ["Squash it before it rises!", "Flatten it before it grows!", "Make it flat before it rises."],
  shotQueen: ["He's aiming down the queen's file. Put a piece in front!", "He's aiming at our queen! Hide her behind a pawn!", "He's locked on! Block for our queen!"],
  shotRook: ["He's aiming down the rook's file. Put a piece in front!", "He's aiming at our rook! Hide it behind a pawn!", "He's locked on! Block for our rook!"],
  rushAsk: ["Put every piece back where it was. Go, go, go!", "Every piece goes back to its square. Hurry!", "Clean up the deck! Every piece back!"],
  rushWell: ["What a memory!", "Every piece is home. Aye!", "Shipshape! I forgot half of those."],
  ballNo: ["The Crystal Ball won't work now.", "The Crystal Ball is resting now.", "No ball now. Use your own eyes."],
  // Answers to a boss's powers (champion-reacts.ts), each true of every power of its kind.
  tricked: [
    "Hey! That's cheating!",
    "I'd do that too, with a drill.",
    "Is that in the rule book?",
    "That's a plank walk for you!",
    "I counted that with six arms.",
    "Not very shipshape of you.",
  ],
  hurt: [
    "No! Not my crewmate!",
    "I need a hug. A big one.",
    "Ow. I felt that in five arms.",
    "You'll be swabbing for that.",
    "We were going fishing, that one and I.",
    "Now I'm drilling mad.",
  ],
  rushed: [
    "Hurry? I only have one speed!",
    "Who let that clock on my ship?",
    "Quick! All hands on it!",
    "Eight arms and no watch. Go!",
    "Row, row, row! Faster than that!",
    "Steady. Fast, but, you know, steady.",
  ],
  stuck: [
    "Stuck? I get tangled every day.",
    "I could drill that loose!",
    "Hang on. Suckers help with that.",
    "Sit tight, matey. It won't be long.",
    "Row with the ones that move.",
    "Wiggle. That always works for me.",
  ],
  closed: [
    "No way through? Sail around.",
    "I had plans for that square!",
    "Less deck, but the same crew.",
    "I know a drill that hates walls.",
    "Hey, who shrank my ship?",
    "New course, crew. Off we go.",
  ],
  aimed: [
    "I see a storm rolling in, crew.",
    "My arms are curling. All eight.",
    "Something smells fishy. It isn't me.",
    "Uh-oh. Everyone hold on to your hat.",
    "Eyes on that, lookout.",
    "Trouble off the bow.",
  ],
  stronger: [
    "Bigger wave? Bigger splash.",
    "Oh good. More boss to put holes in.",
    "It got stronger. I got a drill. We're even.",
    "So they grew. I once grew a hat.",
    "Hm. I may need a longer cord.",
    "Then we row harder.",
  ],
  shrugged: [
    "Ha! Just a drizzle.",
    "I barely spilled my cocoa.",
    "We didn't even rock the boat.",
    "Still afloat! Ding, ding!",
    "My drill's louder than that.",
    "Is it over? Oh, good.",
  ],
  // Cheering you on, a step at a time.
  ahead: [
    "We're ahead! Ring the bell!",
    "High eight! Okay, take turns.",
    "You're a real captain now!",
    "Full sail! Nice steering!",
    "We're winning, and my hat's still on.",
    "Again! Do another one!",
  ],
  streak: [
    "Good move, good move, good move!",
    "You're on a roll. Ships do that too.",
    "This is smoother than my head.",
    "You steer. I'll cheer and drill.",
    "I'd salute, but which arm?",
  ],
  thin: [
    "Their deck looks empty. Keep going!",
    "That's a small crew over there.",
    "I have more arms than they have pieces!",
    "They're down to a rowboat.",
    "Somebody over there is packing up.",
  ],
  nearly: [
    "Almost home. Watch the rocks.",
    "I can smell the harbor, crew!",
    "One more good push, matey.",
    "So close! Don't drop it now.",
    "Easy now. Bring her in slow.",
    "I've got the bell ready.",
  ],
};

/** For one power of one boss, by its moment (king-power-lines.ts has the God King's): at least one for every boss once there are any. */
export const OCTOPUS_POWER_LINES: PowerLines = {
  // Ginger
  freeze: ["Is that ice? I packed for the beach."],
  // Boingo
  pie: ["Pie! I'll need eight napkins."],
  // Grex
  spark: ["No fire on deck! Ship's rules!"],
  // Hollow
  dark: ["Dark as the deep sea. I miss it."],
  // Big Boy
  block: ["Blocks? I've got a drill for that."],
  // Sawyer
  split: ["A saw? Drills are way better."],
  // Wrangler
  drag: ["That's a bad knot, cowboy."],
  // Alfil
  slam: ["He shook the board without a drill!"],
  // Chub & Chirp
  hop: ["He hopped right over the crew!"],
  // Smudgy
  repaint: ["Hey, getting ink on things is my job!"],
  // Moo & Moon
  moonbeam: ["That moon moves my whole house around."],
  // Puddles
  plantMany: ["Seaweed? In here?"],
  // Babur
  place: ["Don't bring that near my drill."],
  // Folio
  fold: ["Can he make me a paper boat?"],
  // Timber
  build: ["I'd help him build. I brought tools."],
  // Dash
  slap: ["He slaps with one paw. Amateur."],
  // Don Dough
  doughRise: ["That bread needs a hole. I can help."],
  // Chandy
  upgrade: ["Nice tool. Mine's louder, though."],
  // Birdie
  trainSmash: ["This is why I travel by boat."],
  // Bramble
  comb: ["Sticky! And I have so many suckers."],
  // The Stranger
  cyclone: ["Drop the sails! Hold my hat!"],
  // The Abominable Snowman
  snowball: ["I can throw eight back!"],
  // Santa
  sleigh: ["I only asked for drill bits."],
  // The Hidden Boss
  bullet: ["He's fast. I'm loud. Fair fight."],
};
