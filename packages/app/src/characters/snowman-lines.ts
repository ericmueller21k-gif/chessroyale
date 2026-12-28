/**
 * What the Abominable Snowman says as a champion (snowman.ts), for each of the God King's cues (godKing.ts KING_LINES): as many lines for
 * each, in the same order, each about as long as his, since the bubbles and the banners are sized for his. The voice he has in his own
 * match (dungeon/holiday/abominable-snowman-lines.ts): big, sleepy and good-natured, fond of naps, snacks and his earmuffs. You beat him, so now
 * he's on your side.
 */
import type { ChampionLines, PowerLines } from "./champion-voices.ts";

export const SNOWMAN_LINES: ChampionLines = {
  intro: [
    "You beat me fair, so now I'm with you. Tap me!",
    "A boss? I've sat on bigger ones.",
    "I packed some snowballs. Say when.",
    "I'll be right here. Wake me up if it gets bad.",
    "Is that the boss? I thought it would be taller than this.",
    "Stay behind me. I'm very wide.",
    "Sixty-four squares, and I've napped on every one.",
    "Hello, little pawns. Stay warm!",
    "Being scared is fine. I'm scared of hot soup.",
    "Let's win this one before my snow starts to melt.",
    "Put your pieces in the middle, like me.",
    "I never forget a boss who woke me up early.",
    "Don't worry. I'm next to you.",
    "You needed somebody big, and I'm the biggest I know.",
    "Think first, then stomp. I'll do the stomping.",
    "It's a snow day. Let's play!",
    "Look after your queen. I'll look after my snack.",
    "What a nice cold board. Let's go to work.",
    "A good start is like fresh snow.",
    "I got out of bed for this, so let's win it.",
    "Show me how you beat me.",
    "That boss is in my spot. Let's move it.",
    "Be slow and be heavy. That's how I win things.",
    "I turned on all my lights. Now everyone can see us win!",
  ],
  idle: ["I'm ready when you are.", "I could eat a snowball.", "Think big, like me.", "Take your time. I'm half asleep.", "I had a dream about this position once…"],
  nudge: ["Need a snowball? Tap me.", "I'm right here if you need me.", "Tap me and I'll throw a big one."],
  queenDanger: ["Your queen is under attack!", "Guard your queen!", "Look at your queen. She's in danger!", "They want your queen! Move her or stand in front!"],
  inCheck: ["Your king's in check! Help him out.", "Check! Cover your king.", "Wake up, your king is under attack!"],
  greatMove: ["Wow! My fur stood right up.", "That one gave me chills!", "Amazing! The boss is shivering."],
  goodMove: ["That was cool!", "I like that!", "Now that's a stomp.", "Keep rolling, it's growing."],
  badMove: ["Oops. We'll be fine.", "Easy… the ice is thin.", "Brr. That one stung.", "Careful, the boss enjoyed that one."],
  crowdCapture: ["Onto my pile!", "One less to throw things at.", "I'll sit on that one!"],
  crowdCheck: ["Check! Watch it slip.", "Their king is sliding around. Chase it!", "Don't stop now. They're snowed in!"],
  bossCapture: ["We lost one. Go, go!", "That was cold. Stay awake.", "Hey! That was ours!"],
  bossBlunder: ["The boss slipped! Find the move!", "It made a mistake. Take the gift!", "It slipped on ice! Go now!", "It's all wobbly! Should I throw one?", "A big mistake! Look for the best move."],
  staggered: ["It still has snow in its ears!", "See? It's wobbly.", "It can't see. Go while it's dizzy!"],
  struck: ["That was a big one.", "Three scoops, just for you!", "I made those extra cold!", "Right in the face. I'm good!"],
  kingPlays: ["Watch this throw.", "Let me get this one.", "My turn. Mind the snow.", "I'll take this one for you."],
  winning: ["This is going great.", "We're nearly there. Watch for thin ice.", "We're bigger than they are now. Good.", "Every square we take gets a little snowier."],
  losing: ["It's getting cold. I'm still here, though.", "We're behind. A big snowball could help.", "Ow. I've had worse winters.", "This part is uphill. I'll push from behind."],
  spent: ["I'm all out of snow. You do the rest.", "No snowballs left. You can do this.", "I threw every one. Keep on going.", "My arms are empty. Your moves now."],
  lastStand: ["Get behind me! I'm the wall now.", "Nobody gets past me!", "Get back! I brought my own wall!", "Go! I'll sit right here."],
  lastWords: ["I need… a long nap.", "Tell everyone I was the big one.", "Go on without me. I'll lie here a while."],
  rise: ["That was a very good nap.", "I'm up. Who's been standing on me?", "I'm getting up one last time, just for you."],
  blizzard: [
    "Our queen walked through that whole blizzard!",
    "Everyone is frozen except our queen. She's ready.",
    "All ice, and our queen didn't even shiver!",
    "That storm went around our queen.",
  ],
  blizzardKing: ["Everyone's frozen! Only our king can move for now.", "The storm missed our king. He'll have to walk.", "All stuck in ice. Only the king moves.", "Only our king is free. Go easy."],
  blizzardOne: ["The storm missed one of our pieces. Use it well!", "All frozen but one for now. Pick a good move.", "One of ours shook off the ice!", "Only one piece can move. The cracked ice is next."],
  thaw: ["The ice is cracking! More of us can move.", "It's melting! Some can move now.", "Some of us are free. The rest soon.", "The ice is breaking! Back to work.", "It's melting! More can move."],
  thawed: ["The ice is all gone. Everybody up!", "All melted! Every piece can move again.", "The storm is over. I kind of miss it."],
  funhouse: ["Why is the floor up there?", "That clown moved for us! We can fix it.", "He took our turn? Fine. We'll go on from here.", "I'm dizzy, and I'm very heavy."],
  showdown: ["We have to pick a duel. Pick the right one!", "At least one duel is a trap. Be careful!", "Our next move is a duel. Go slow!"],
  fullMoon: ["The moon made him a lot stronger! Every move counts now.", "He's almost as strong as I am now. Please be careful!", "That moon woke him up. He plays his very best now!", "I like a night with a moon. He likes it more."],
  mateThreat: ["Mate is close! Cover the king.", "They're close to mate. Look again!", "It's at our door! Guard the king!"],
  queenLost: ["Our queen is gone. Keep fighting!", "Not the queen! I liked her.", "They took our queen. Stick together."],
  queenWon: ["We got their queen!", "Their queen is on my pile now!", "Bye-bye, queen! Keep on going!"],
  foeIntro: ["This boss has a strong, strange power. I feel it.", "Careful. My arms feel weak next to this one.", "This boss is a different kind. Trust your own moves."],
  foeBlocked: ["My snow… it won't stick to him!", "Nothing! He melts whatever I throw.", "I can't reach him. You'll have to win this one."],
  fireTile: [
    "That tile is hot! Don't stand there too long, please!",
    "That square's on fire! Get off it soon.",
    "Hot ground! I hate hot ground. Step off!",
    "There's fire under you. Move soon!",
  ],
  dough: ["Sit on it before it rises!", "Squash it before it grows!", "Flatten the dough before it rises."],
  shotQueen: ["He's aiming down our queen's file. Put a piece in front!", "He's aiming at our queen. Hide her behind a pawn!", "He's locked on! Block the way to our queen!"],
  shotRook: ["He's aiming down our rook's file. Put a piece in front!", "He's aiming at our rook. Hide it behind a pawn!", "He's locked on! Block the way to our rook!"],
  rushAsk: ["Put all the pieces back where they were. Hurry up!", "Every piece goes on its own square. Quick!", "You saw the board. Put it back, fast!"],
  rushWell: ["You remembered it!", "Every piece is home. Nice!", "Good eyes! That looks like our board again."],
  ballNo: ["The Crystal Ball can't be used now.", "The Crystal Ball is asleep now.", "No ball right now. Use your eyes."],
  // Answers to a boss's powers (champion-reacts.ts), each true of every power of its kind.
  tricked: [
    "Hey! Is that even allowed?",
    "I saw that. I had one eye open.",
    "That's cheating, and I should know.",
    "Did the board just change?",
    "I don't get it, and I don't like it.",
    "My earmuffs are spinning.",
  ],
  hurt: [
    "Hey, I was saving that one!",
    "Now I'm wide awake.",
    "That one was my favorite. They all are.",
    "Oh, you'll get snow down your back for that.",
    "I'm going to need a hug.",
    "That was one of the little ones!",
  ],
  rushed: [
    "I don't do anything this fast.",
    "Slow down, clock. It's nap time.",
    "I'm hurrying. This is me hurrying.",
    "Snow falls slowly, and it still gets there.",
    "Who let the clock out of its cage?",
    "Pick one and stomp on it.",
  ],
  stuck: [
    "I can lift them if you need me to.",
    "I've been stuck in a chimney. It passes.",
    "Breathe on them. It works on windows.",
    "Hang in there, little guys.",
    "That's one way to make them sit still.",
    "Use the ones that can still wiggle.",
  ],
  closed: [
    "I've got a wall like that at home.",
    "We'll go around it. I always have to.",
    "Now where am I going to lie down?",
    "Somebody should shovel that.",
    "I'd squeeze by, but look at me.",
    "There's still plenty of floor.",
  ],
  aimed: [
    "I hear a rumble, and it isn't my belly.",
    "My fur says something is coming.",
    "I don't like how quiet it got.",
    "Keep an eye on that. I'll keep the other.",
    "That's the face I make before I throw.",
    "There's something big up the hill.",
  ],
  stronger: [
    "It's growing. I know the feeling.",
    "I'm still bigger. I checked.",
    "Fine. I'll need a bigger snowball.",
    "Whatever they're eating, I want some.",
    "Great. More of them to sit on.",
    "The bigger they are, the harder I throw.",
  ],
  shrugged: [
    "That tickled.",
    "Was that it? I had my eyes shut.",
    "I've been hit by harder snowflakes.",
    "Okay! Back to what we were doing.",
    "I didn't feel a thing. I'm mostly fur.",
    "It missed us, and I'm hard to miss.",
  ],
  // Cheering you on, a step at a time.
  ahead: [
    "We're ahead! I'm doing my happy stomp.",
    "You're good. No wonder you beat me.",
    "It's all downhill from here, like a sled.",
    "Another one for the pile, please.",
    "This is better than a snow day.",
    "My lights blink faster when we're ahead.",
  ],
  streak: [
    "You're on a roll, like a big snowball.",
    "Good move after good move. Show-off!",
    "I'd clap, but it starts avalanches.",
    "You're so hot I might melt.",
    "Keep that up and I'll stay awake.",
  ],
  thin: [
    "There's hardly anyone left over there.",
    "I could carry all of them in one arm.",
    "They're melting away. Keep it up!",
    "I count just a few, and I count slowly.",
    "That side looks like spring already.",
  ],
  nearly: [
    "Almost done. I can hear my bed calling.",
    "Careful now. The last step is slippery.",
    "One more good push!",
    "I'm holding my breath, so be quick.",
    "I'll make room on the pile for a king.",
    "So close! I can taste the hot cocoa.",
  ],
};

/** For one power of one boss, by its moment (king-power-lines.ts has the God King's): at least one for every boss once there are any. */
export const SNOWMAN_POWER_LINES: PowerLines = {
  // Ginger
  freeze: ["A cookie that freezes things? I'm jealous."],
  // Boingo
  pie: ["Is it banana cream? Asking for me."],
  // Grex
  spark: ["No fire, please! I'm mostly snow."],
  // Hollow
  dark: ["Good thing I'm wearing lights."],
  // Big Boy
  block: ["He left his toys out. I'll step on one."],
  // Sawyer
  split: ["He cut a pawn in two, and now I'm hungry."],
  // Wrangler
  drag: ["Nobody has ever roped me. I'm too round."],
  // Alfil
  fuse: ["Now there's an animal my size!"],
  // Chub & Chirp
  hop: ["That rabbit hops like the floor is hot."],
  // Smudgy
  camouflage: ["I hide in snow. He hides in paint."],
  // Moo & Moon
  moonbeam: ["Turn off that light! I'm half asleep."],
  // Puddles
  plantMany: ["Nothing grows where I live. This is weird."],
  cheer: ["He's proud of his plant. That's sweet."],
  // Babur
  place: ["I tried to hold a balloon once. It popped."],
  // Folio
  fold: ["I've got a paper snowflake just like it."],
  // Timber
  build: ["That's a nice pile of sticks. Mine's snow."],
  // Dash
  slap: ["That cat is too fast for this early."],
  // Don Dough
  doughRise: ["It's puffing up. Is dinner ready?"],
  // Chandy
  lockOn: ["Is that red dot on me? I'm a big target."],
  // Birdie
  trainSignal: ["Trains stop for snow. They stop for me."],
  // Bramble
  comb: ["Don't step in it. It never comes out of fur."],
  // The Stranger
  frostfire: ["Hot and cold at once? Pick one, pal."],
  // The Abominable Snowman
  snowball: ["Hey! That's my move, and that's my face!"],
  // Santa
  sleigh: ["Don't tell him I left my wall."],
  // The Hidden Boss
  bullet: ["He took our time! I need that for naps."],
};
