/**
 * What the Turtle says (turtle.ts), for each of the God King's cues (godKing.ts KING_LINES): as many lines for each, in the same order,
 * each about as long as his, since the bubbles and the banners are sized for his. A very small lord of a very small castle, and very proud
 * of it: he talks of his wall, his gate, his flag and his spoon as if they were an army. A line that teaches still says what to do.
 */
import type { ChampionLines, PowerLines } from "./champion-voices.ts";

export const TURTLE_LINES: ChampionLines = {
  intro: [
    "My castle is yours. Tap me when you need it.",
    "A boss? I have a gate for that.",
    "Spoon's ready. Say the word.",
    "I'll be on my wall. Shout if it gets bad.",
    "Is that the boss? It would never fit through my front gate.",
    "Stand tall. This is me trying.",
    "Sixty-four squares, and I'd like a castle on each.",
    "Line up, pawns. We're all short here.",
    "I'm slow to start, and slower to give up.",
    "I am lord of all this. It's mostly on my back.",
    "Hold the middle. I'll hold my spoon.",
    "I've never lost a castle. I wear mine to bed.",
    "Easy now. I'm right beside you.",
    "You called for an army. I'm the army. I brought a spoon.",
    "Don't rush. I have never rushed in my life.",
    "My flag is up. We can begin.",
    "Watch your queen. She can stay in my spare room.",
    "It's a fine day to defend a very small wall.",
    "A good start needs a good wall.",
    "I walked here. I left home last Tuesday.",
    "Show me how a lord plays.",
    "That boss is loud. My castle is not amused.",
    "Slow and steady. Then we hit it with a rock.",
    "Raise the flag! It only goes up this high, but raise it.",
  ],
  idle: ["The gate's open. Go ahead.", "My spoon is getting cold.", "Think like a wall.", "Take your time. I always take mine.", "I once thought for a week. It was a nice week."],
  nudge: ["Need a rock? Tap me.", "I'm home all day if you need me.", "Tap me and I'll throw a rock."],
  queenDanger: ["They're after your queen!", "Wall in the queen!", "Your queen is in trouble. Get her out!", "They're coming for your queen! Move her or block them!"],
  inCheck: ["Check! Someone's at the king's door.", "Check! Wall off the king.", "Look up, your king is under attack!"],
  greatMove: ["Oh, my! I felt that in my wall.", "I'm naming a tower after you.", "Superb! My flag stood right up."],
  goodMove: ["Very lordly!", "A solid move.", "That's a good brick.", "Yes! Stack another on it."],
  badMove: ["Hm. We can patch that.", "Easy… that was our brick.", "Ouch. I'll sweep it up.", "Careful, the boss liked that one."],
  crowdCapture: ["Off my lawn!", "One less at the gate, then.", "Put it in my dungeon!"],
  crowdCheck: ["Check! Knock on his door.", "Their king is out of his castle!", "Don't stop now. He has nowhere to hide!"],
  bossCapture: ["One brick gone. Go on!", "There goes a brick. Hold on.", "Hey! Give it back!"],
  bossBlunder: ["The boss slipped! Get it!", "A gift, right at my gate. Take it!", "It tripped. Go get it.", "It's wobbly! Should I throw a rock?", "A big mistake! Find the best move."],
  staggered: ["It has a pebble in its ear now!", "See? It wobbles.", "It's seeing stars. Go while it's dizzy!"],
  struck: ["Mind your head.", "Two rocks and my front gate!", "I threw my gate at it!", "I'll need that gate back later."],
  kingPlays: ["Watch the spoon.", "A lord will handle this.", "My turn. Mind your heads.", "Allow me. I do have a spoon."],
  winning: ["What a nice view!", "We're nearly there. Shut the gate behind you.", "We've got the high ground. I love it.", "One more square and I'll need a map."],
  losing: ["A dark day. My candle is still lit.", "We're behind. A good rock might help.", "A few cracks. The wall still stands.", "It's a long way up. I'm used to long ways."],
  spent: ["I'm out of rocks. The rest is up to you.", "No rocks left. You've got this.", "I threw every one. Fight on.", "My spoon is empty. Your moves now."],
  lastStand: ["Everybody behind me! Gate down!", "Nobody gets in here!", "Get back! I'm shutting the gate!", "Go on! I'm already at home."],
  lastWords: ["Water… my… plants.", "Tell them it was a big castle.", "Go on. I just have to get turned over."],
  rise: ["I'm up! Who tipped me over?", "Up again. It only took all day.", "I'm back on my feet, and so is my house."],
  blizzard: [
    "Our queen walked right out of that storm!",
    "Everyone's frozen but our queen. She's ready.",
    "Ice all over, and the queen is just fine!",
    "That storm didn't dare touch our queen.",
  ],
  blizzardKing: ["My gate is frozen shut! Only our king can move now.", "The storm went around our king. Walk him slowly.", "We're all iced in. Only the king moves.", "Only our king is free. Slow and easy."],
  blizzardOne: ["The storm missed one of ours. Use it well!", "Just one of ours can move now. Take your time.", "One of ours got out of the ice!", "One piece can move. The cracked ice melts next."],
  thaw: ["I hear the ice cracking! More of us can move.", "It's melting! Some can move again.", "A few of us are free. The rest soon.", "The ice breaks! We're free to march.", "Drip, drip! More can move."],
  thawed: ["The ice is gone. Everybody out you go!", "My roof is dripping! Every piece can move.", "The storm is over. My gate is stuck."],
  funhouse: ["Who turned my house over?", "That clown moved for us! We'll fix it.", "He took our turn? Fine. We'll start from here.", "I do not do well upside down."],
  showdown: ["He wants a duel. Pick the right one, slowly!", "At least one duel is a trap. Look hard!", "We must duel next. Choose with care!"],
  fullMoon: ["The moon made him much stronger! Every move counts now.", "He's strong enough to knock my wall down. Be careful!", "The moon is up, and he plays his very best now!", "That moon is bright. I'll close my one window."],
  mateThreat: ["Mate is close! Wall in the king.", "They're near mate. Look again!", "They're at the gate! Guard the king!"],
  queenLost: ["Our queen is gone. Fight on!", "Not the queen! She was my guest.", "They took our queen. Hold the wall."],
  queenWon: ["There goes a queen!", "Their queen is in my dungeon!", "Down goes the queen. Keep on!"],
  foeIntro: ["I feel a strong power. My candle is shaking.", "Careful. My wall feels weak next to this one.", "I can't help much with this one. Trust your own moves."],
  foeBlocked: ["My rocks… they won't touch him!", "Nothing! They went right through him.", "I can't throw that far. This one is up to you."],
  fireTile: [
    "That tile is hot! Don't stand on it for too long!",
    "That square is a stove! Get off it soon.",
    "Hot ground! I'd run, and I never run.",
    "Your feet are on fire! Move soon.",
  ],
  dough: ["Flatten it before it rises!", "Sit on it before it grows!", "Squash the dough before it rises."],
  shotQueen: ["He's aiming down the queen's file. Build a wall in front!", "He's aiming at our queen. Put a pawn in his way!", "He's locked on! Wall off our queen!"],
  shotRook: ["He's aiming down the rook's file. Build a wall in front!", "He's aiming at our rook! That's family! Block him!", "He's locked on! Wall off our rook!"],
  rushAsk: ["Clean up! Every piece goes back where it was. Hurry!", "Every piece has its own square. Quick, quick!", "What a mess! Put the board back, fast!"],
  rushWell: ["Clean as a castle!", "Every piece is home. Lovely!", "Sharp eyes! I'd lose my own keys."],
  ballNo: ["The Crystal Ball won't open today.", "The Crystal Ball is all fog now.", "No ball today. Look from the wall."],
  // Answers to a boss's powers (champion-reacts.ts), each true of every power of its kind.
  tricked: [
    "I'd like to speak to its lord.",
    "That's not in my rule book.",
    "I turned around for one second!",
    "Rude! And in front of my castle.",
    "I'm writing a very stern letter.",
    "My flag has never been so angry.",
  ],
  hurt: [
    "Hey, that one paid rent!",
    "I'm lowering my flag halfway.",
    "That was one of my best bricks.",
    "You'll get a rock for that.",
    "I knew that one. It waved at me.",
    "Now my spoon is shaking.",
  ],
  rushed: [
    "Hurry? I don't know that word.",
    "I am going as fast as I can.",
    "Tell the clock I'm not home.",
    "I took a week to get here!",
    "Somebody carry me!",
    "Quick! Well, quick for me.",
  ],
  stuck: [
    "Stuck? I call that being home.",
    "I was stuck on my back once. All June.",
    "Sit tight. I'm very good at it.",
    "It's not so bad. Bring a book.",
    "They can guard that spot for now.",
    "Use the ones that still have legs.",
  ],
  closed: [
    "Who put a wall there? It wasn't me.",
    "Nice wall. Mine is nicer.",
    "Then we'll take the long way.",
    "I'd knock, but I see no door.",
    "The board is getting as small as me.",
    "I was going to plant beans there.",
  ],
  aimed: [
    "I'm keeping one hand on the gate.",
    "Something is coming. I can feel it.",
    "My candle just blew out. Bad sign.",
    "I don't like that at all.",
    "Is it too late to dig a moat?",
    "Heads down, everybody!",
  ],
  stronger: [
    "It got bigger. I'm still this big.",
    "I'll need a bigger spoon.",
    "Fine. I'll add another brick.",
    "Do they make that in my size?",
    "Big things fall over louder.",
    "I have seen taller weeds.",
  ],
  shrugged: [
    "Not even a crack!",
    "Did somebody knock?",
    "I was hiding for nothing.",
    "The wall held. It always does.",
    "I've had worse from pigeons.",
    "Okay, the gate can open again.",
  ],
  // Cheering you on, a step at a time.
  ahead: [
    "We're ahead! Ring my tiny bell!",
    "At this rate I'll need a new wing.",
    "You may sit at my table. It's small.",
    "My flag is waving by itself!",
    "I knew it. I told all my bricks.",
    "Another win for the little guy.",
  ],
  streak: [
    "Brick by brick, just like that!",
    "You could build a castle like this.",
    "I'd run a victory lap, but it's late.",
    "One good move after another. Lordly!",
    "Don't change a thing.",
  ],
  thin: [
    "They'd all fit in my castle now.",
    "I count five of them. Or two. Few!",
    "Their wall is mostly holes.",
    "It's getting quiet over there.",
    "Not many left. Pull up the bridge!",
  ],
  nearly: [
    "Almost there, and I should know slow.",
    "I'm saving a room for that crown.",
    "One more push. I'll push too.",
    "Easy now. Don't trip at the door.",
    "I can see the end from my roof!",
    "I'm so proud I could walk faster.",
  ],
};

/** For one power of one boss, by its moment (king-power-lines.ts has the God King's): at least one for every boss once there are any. */
export const TURTLE_POWER_LINES: PowerLines = {
  // Ginger
  freeze: ["Beaten by a cookie. I'm eating the next one."],
  // Boingo
  pie: ["Pie on my wall! That will never come out."],
  // Grex
  spark: ["No sparks! I have wooden parts."],
  // Hollow
  dark: ["Good thing I left a candle on."],
  // Big Boy
  block: ["That's a nice brick. May I keep it?"],
  // Sawyer
  split: ["You keep that saw away from my gate!"],
  // Wrangler
  drag: ["Try to rope me. I weigh as much as a house."],
  // Alfil
  slam: ["That elephant shook my dishes!"],
  // Chub & Chirp
  hop: ["A rabbit. We've raced. I won."],
  // Smudgy
  repaint: ["You paint my castle and we're done talking."],
  // Moo & Moon
  moonbeam: ["That cow has a very bright lamp."],
  // Puddles
  plantMany: ["Not in front of my window, please."],
  // Babur
  place: ["Let go of that balloon near my flag."],
  // Folio
  fold: ["Paper walls? I'd never sleep at night."],
  // Timber
  build: ["Sticks? A real house is stone, my friend."],
  // Dash
  slap: ["That cat has had too much coffee."],
  // Don Dough
  doughRise: ["Is it done yet? I brought a spoon."],
  // Chandy
  upgrade: ["That's a lot of rifle for one small castle."],
  // Birdie
  trainSmash: ["A train, through my front yard?"],
  // Bramble
  comb: ["I'm slow enough already. Stay off the honey!"],
  // The Stranger
  cyclone: ["Hold on to my flag, somebody!"],
  // The Abominable Snowman
  snowball: ["I'm not shoveling that."],
  // Santa
  sleigh: ["My chimney is too small for him."],
  // The Hidden Boss
  bullet: ["He took our time! I need all of mine."],
};
