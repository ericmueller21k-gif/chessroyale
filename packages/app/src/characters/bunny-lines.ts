/**
 * What the Bunny says (bunny.ts), for each of the God King's cues (godKing.ts KING_LINES): as many lines for each, in the same order,
 * each about as long as his, since the bubbles and the banners are sized for his. He is cheerful and polite, also while he throws eggs.
 */
import type { ChampionLines, PowerLines } from "./champion-voices.ts";

export const BUNNY_LINES: ChampionLines = {
  intro: [
    "Hello! Tap me when you would like an egg thrown.",
    "What a big boss! I packed extra eggs.",
    "My basket is full. Just ask!",
    "I'll be right here. Call me if it gets messy.",
    "Good morning, boss! I am so sorry about all these eggs.",
    "Ears up, everyone. We can do this!",
    "I counted sixty-four squares. There's an egg for each one.",
    "Good luck, little pawns. I like you.",
    "It's fine to be nervous. My nose always twitches.",
    "I painted these eggs myself. The boss can have some.",
    "Hop into the center and stay close together.",
    "Every egg in here has a boss's name on it.",
    "Don't worry. I hop beside you.",
    "You needed a champion, and I had a free afternoon!",
    "Look twice, then hop once. I'll watch the rest.",
    "The sun is out. Let's begin!",
    "Please take care of your queen. She was so nice to me.",
    "The board looks lovely. Let's go win on it.",
    "A good start is worth ten eggs.",
    "I skipped my second breakfast for this fight.",
    "Show me your very best hop.",
    "This boss looks grumpy. Eggs might help.",
    "Take your time and be kind. Then throw an egg.",
    "Thank you all for coming. This will be a good one!",
  ],
  idle: ["I'm ready when you are!", "I am sorting my eggs.", "Think it over, friend.", "Take your time. I brought a snack.", "I have seen this spot before, in a garden…"],
  nudge: ["Need an egg? Tap me.", "I'm right here if you need me!", "Say please and I'll throw an egg."],
  queenDanger: ["Your queen is under attack!", "Help the queen!", "Oh no, your queen! She's in danger!", "They're chasing your queen. Move her or cover her!"],
  inCheck: ["Your king's in check! Help him.", "Check! Cover the king.", "Quick, your king is under attack!"],
  greatMove: ["Wonderful! My ears stood up.", "That one deserves an egg!", "Beautiful! The boss is upset."],
  goodMove: ["Nice hop!", "What a move!", "Oh, I like that.", "That was very neat."],
  badMove: ["Oh. That's all right.", "Careful… it saw that one.", "Ow. We can fix it.", "Slow down, the boss liked that."],
  crowdCapture: ["Into the basket!", "That's one less to worry about.", "Got it! Thank you!"],
  crowdCheck: ["Check! Sorry, boss.", "Their king is hopping away. Chase it!", "Stay with them. They're nearly stuck!"],
  bossCapture: ["Oh no. Keep hopping.", "That was rude. Stay careful.", "I liked that piece!"],
  bossBlunder: ["It slipped! Find the best move.", "Oh, it made a mistake! Look closely.", "It tripped. Let's use that.", "It's all wobbly! Want me to throw an egg?", "That was a mistake! Find the best move."],
  staggered: ["It still has egg in its ears!", "Look! It wobbles.", "It's dizzy. Go on while it lasts!"],
  struck: ["Sorry about that!", "Have an egg, my friend!", "That egg was fresh!", "Right on the nose. Oops!"],
  kingPlays: ["Watch this throw.", "May I have this one?", "My turn! Watch the eggs.", "Let me help with this one."],
  winning: ["This is going well!", "We're nearly there. Please stay careful.", "We're ahead now. Well done!", "Every square we take makes my tail wiggle."],
  losing: ["It's kind of gloomy. I'm still here.", "We're behind. An egg might turn it.", "That one hurt. Chin up, friend.", "This part is hard. We'll hop through it."],
  spent: ["My basket is empty. The rest is yours.", "No eggs left. I believe in you!", "I threw every egg. Please keep going.", "I'm all out of eggs. Your moves now."],
  lastStand: ["Hop back! I'll take this one.", "Not my friends!", "Behind me! I have a basket!", "Go on! I'll take care of this."],
  lastWords: ["Save… me… an egg.", "Please tell them I was brave.", "Go on without me. I'll take a nap."],
  rise: ["I feel much better now.", "I'm up again! Where's my basket?", "I'm up one last time, and it's for you."],
  blizzard: [
    "Our queen kept warm through that whole storm!",
    "Everyone is frozen but our queen. She's ready.",
    "It's icy out there, but the queen is all right!",
    "That storm missed our queen. Phew!",
  ],
  blizzardKing: ["Brr! Only our king can move, for now.", "The storm missed only the king. Careful, sir!", "We're all stuck. Only the king can hop.", "Only the king is free. Go gently."],
  blizzardOne: ["The storm missed one of us. Use it kindly!", "All frozen but one, for now. Choose well.", "One of ours hopped out of the ice!", "Only one piece can move. The cracked ice melts next."],
  thaw: ["The ice is cracking! More of us can move.", "It's melting! Our pieces can hop.", "Some of us are free. The rest soon.", "The ice is breaking! Let's hop back in.", "Melting! More of us can hop."],
  thawed: ["The ice is gone. Come on, everyone!", "All warm again! Every piece is ours.", "The storm is over. We can all move!"],
  funhouse: ["Upside down? My poor eggs!", "That clown moved our piece! We'll fix it.", "He moved for us? That's fine. We'll go from there.", "I don't like clowns. Stay near me."],
  showdown: ["We have to take a duel. Choose the right one!", "At least one duel is a trap. Look closely!", "Our next move is a duel. Find the best one!"],
  fullMoon: ["The moon made him stronger! Every move matters now.", "Oh my, he's nearly as strong as me now. Please be careful!", "The moon woke him up. He plays his very best now!", "What a pretty moon. He's much stronger under it."],
  mateThreat: ["Mate is close! Cover the king.", "It threatens mate. Look again!", "It's at the door. Cover the king!"],
  queenLost: ["Our queen is gone. Keep going!", "Oh, the queen! I'll miss her.", "They took our queen. Stay close."],
  queenWon: ["We got their queen!", "Their queen is in my basket!", "Bye-bye, queen! Hop to it!"],
  foeIntro: ["My nose is twitching. This boss is very strong!", "Careful. My eggs feel weak against this one.", "This boss isn't like the others. Trust your own moves!"],
  foeBlocked: ["My egg... it went right through!", "Nothing! My eggs just bounce off him.", "My eggs don't work on him. It's up to you now!"],
  fireTile: [
    "That tile is hot! Please don't stay long.",
    "That square's hot! Hop off it soon.",
    "Hot, hot, hot! Hop off before it flares.",
    "There's fire under you. Hop away!",
  ],
  dough: ["Squish the dough, or it'll rise!", "Hop on the dough, or it'll grow!", "Squish the dough before it rises."],
  shotQueen: ["He's aiming down our queen's file. Put a piece in front!", "He's aiming at our queen. Hide her behind a pawn!", "He's locked on! Block the line to our queen!"],
  shotRook: ["He's aiming down our rook's file. Put a piece in front!", "He's aiming at our rook. Hide it behind a pawn!", "He's locked on! Block the line to our rook!"],
  rushAsk: ["Please put the pieces back where they were. Hurry!", "Every piece to its own square. Quick, quick!", "You saw the board. Put it back, fast!"],
  rushWell: ["What a good memory!", "Every piece is home. Great job!", "Sharp eyes! The board looks neat again."],
  ballNo: ["The Crystal Ball can't be used now.", "The Crystal Ball is napping now.", "No ball now. Let's use our eyes."],
  // Answers to a boss's powers (champion-reacts.ts), each true of every power of its kind.
  tricked: [
    "Excuse me! That's cheating!",
    "That was sneaky, and I had just cleaned up.",
    "I'm telling on you!",
    "My ears went flat. That's not nice.",
    "You didn't even say please!",
    "I'm trying really hard to be nice.",
  ],
  hurt: [
    "We were friends!",
    "I had an egg painted for them.",
    "That one always shared snacks.",
    "Oh, that's mean.",
    "There's a carrot waiting for them back home.",
    "You made a bunny mad.",
  ],
  rushed: [
    "I'm a bunny. We're good at fast.",
    "I'm not late, I'm not late. Are we late?",
    "My nose can't keep up!",
    "Little hops. One move at a time.",
    "My heart beats this fast all day. Easy.",
    "Quick paws! You can do it.",
  ],
  stuck: [
    "Don't worry, we'll wait for you!",
    "Wiggle! It always works for me.",
    "Who can still hop? Paws up, please.",
    "I'd bring them a snack if I could reach.",
    "Let them go, or no eggs for you!",
    "Nobody said we were playing freeze tag.",
  ],
  closed: [
    "Never mind. I'm good at digging.",
    "That's not where fences go!",
    "I'll hop the long way. I like a walk.",
    "Who left that mess on our board?",
    "There's plenty of room left.",
    "That's why my burrow has six doors.",
  ],
  aimed: [
    "I heard a rustle. I don't like it.",
    "My tail is puffed up. That's never good.",
    "I'd hide under the porch, but you need me.",
    "I'm not scared. I'm just hugging this egg.",
    "What is that one up to?",
    "Let's be a few hops ahead of it.",
  ],
  stronger: [
    "Somebody ate their vegetables today.",
    "Could we have some of that too, please?",
    "I was hoping they'd just get sleepy.",
    "That's okay. I'm small and I'm fine.",
    "I need a bigger basket. Give me a moment.",
    "We have you, though.",
  ],
  shrugged: [
    "Oh! We're fine.",
    "I had my eyes shut. Is it over?",
    "You can try again after a nap.",
    "I've had scarier things in my salad.",
    "Better luck next time!",
    "Phew! Where were we?",
  ],
  // Cheering you on, a step at a time.
  ahead: [
    "We're winning! Can you tell?",
    "That was so good I dropped an egg.",
    "You're very good at this, you know.",
    "I'm doing a little dance!",
    "More of that, please, and thank you!",
    "I knew I picked the right friend.",
  ],
  streak: [
    "That's a lot of good hops in a row!",
    "I'm clapping. It's quiet, with paws.",
    "How are you doing that? Do more!",
    "You're rolling like an egg downhill!",
    "I'd share my last carrot with you.",
  ],
  thin: [
    "It's getting very roomy over there.",
    "They could all fit in my basket now.",
    "The boss looks a bit lonely. Don't stop now.",
    "Hop, hop, hop. They're running out!",
    "That side used to be so noisy. Listen.",
  ],
  nearly: [
    "Almost home! I can smell the garden.",
    "Don't look at me. Look at the board!",
    "Just a few more hops. Easy.",
    "I'm too excited to hold this egg still.",
    "I'll start the cake. You finish the boss.",
    "You did the hard part. Careful hops now.",
  ],
};

/** For one power of one boss, by its moment (king-power-lines.ts has the God King's): at least one for every boss once there are any. */
export const BUNNY_POWER_LINES: PowerLines = {
  // Ginger
  freeze: ["That's the wrong kind of icing, sir!"],
  // Boingo
  pie: ["I love pie. Please don't throw it."],
  // Grex
  spark: ["Please don't start fires near my fur!"],
  // Hollow
  dark: ["It's dark. Can someone hold my paw?"],
  // Big Boy
  block: ["Can I play with that after we win?"],
  // Sawyer
  split: ["That pawn is two pawns. I counted twice."],
  // Wrangler
  drag: ["No pulling! Our friend was comfy there."],
  // Alfil
  fuse: ["Two pawns hugged and became an elephant!"],
  // Chub & Chirp
  hop: ["That rabbit is good. I'm a little jealous."],
  // Smudgy
  camouflage: ["One of those pawns smells like paint."],
  // Moo & Moon
  moonbeam: ["Could the moon pick on someone else?"],
  // Puddles
  plantMany: ["Please tell me those are carrot seeds."],
  cheer: ["He grew a soldier! I only grow radishes."],
  // Babur
  place: ["I love balloons, but not that one."],
  // Folio
  fold: ["Paper cuts are the worst. Hold on, friend!"],
  // Timber
  build: ["My burrow has twigs too. They don't fight."],
  // Dash
  slap: ["No slapping! Use your words, kitty."],
  // Don Dough
  doughRise: ["It smells wonderful, and it's an enemy."],
  // Chandy
  lockOn: ["Please point that somewhere else, sir."],
  // Birdie
  trainSignal: ["I don't have a ticket for that train!"],
  // Bramble
  comb: ["It smells so good! Paws off it, everyone!"],
  // The Stranger
  frostfire: ["Brr! Please hop away as soon as you thaw."],
  // The Abominable Snowman
  snowball: ["Snowball fights are fun when I'm throwing."],
  // Santa
  sleigh: ["He brought presents, and they all bite."],
  // The Hidden Boss
  bullet: ["Everyone, hop faster! He shrank the clock."],
};
