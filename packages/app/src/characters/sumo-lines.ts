/**
 * What the Sumo Wrestler says (sumo.ts), for each of the God King's cues (godKing.ts KING_LINES): as many lines for each, in the same
 * order, each about as long as his, since the bubbles and the banners are sized for his. Calm, polite and very sure of himself: he talks
 * of pushing, balance, his ring and standing his ground. A line that teaches still says what to do.
 */
import type { ChampionLines, PowerLines } from "./champion-voices.ts";

export const SUMO_LINES: ChampionLines = {
  intro: [
    "I'm right behind you. Tap me when you need a push.",
    "Good evening, boss. You're in my ring.",
    "I'm ready. Give me the word.",
    "I'll hold my ground. Call me if it pushes.",
    "I bowed to the boss. It didn't bow back. I'll remember that.",
    "Feet wide, knees bent. Now we play.",
    "Sixty-four squares. It's an odd ring, but I like it.",
    "Pawns, hold your line. I do.",
    "Everyone wobbles at first. Find your feet.",
    "I'm very polite, right up until the first push.",
    "Hold the center. That's the whole secret.",
    "I've been pushed by better bosses than this one.",
    "Breathe. I'm not going anywhere.",
    "I practiced one push all winter long. Watch this.",
    "Take your time to think. Then push with everything.",
    "I've stomped twice. It has begun.",
    "Watch your queen. Keep her well inside the ring.",
    "The ring is swept and ready. Let us begin.",
    "A good start is all in the feet.",
    "I warmed up all day. My palms are ready.",
    "Show me how you stand your ground.",
    "The boss is near the edge. Let's help it over.",
    "Balance first, then the push. Bosses hate that.",
    "Tighten your belt. We finish this inside the ring.",
  ],
  idle: ["Ready when you are.", "My palms are getting restless.", "Think from the feet.", "Take your time. I like to stand.", "I've seen this stance before. It tips over…"],
  nudge: ["Need a push? Tap me.", "I'm right here if you need a push.", "Say the word and I'll push."],
  queenDanger: ["Your queen is under attack!", "Protect the queen!", "Look at your queen. She's in danger!", "They're pushing at your queen. Move her or block them!"],
  inCheck: ["Your king is in check! Answer it.", "Check! Cover the king.", "Look up! Your king is being pushed!"],
  greatMove: ["Beautiful! I felt that push.", "I bow to that move.", "Perfect. The boss lost its footing."],
  goodMove: ["Well pushed!", "Good footing.", "That was solid.", "Yes. Keep leaning on them."],
  badMove: ["Hm. Just a wobble.", "Steady… feet first.", "We slipped. Stand firm.", "Careful, the boss is leaning in."],
  crowdCapture: ["Out of the ring!", "Thank you for the match.", "That one is out. Next!"],
  crowdCheck: ["Check! Lean on it.", "Their king is backing up. Follow!", "Keep pushing. The edge is right behind them!"],
  bossCapture: ["We lost one. Dig in!", "It pushes back. Hold on.", "Now it's our push!"],
  bossBlunder: ["The boss slipped! Push now!", "It's leaning too far. Push it over!", "It lost its footing. Go!", "It's off balance! Want me to finish?", "A bad step! Find the best push."],
  staggered: ["It's still wobbling from my push!", "See? It wobbles.", "It's off balance. Push while it lasts!"],
  struck: ["Thank you. Next.", "One palm, the other, then both!", "You'll see my handprints!", "It felt every one of those."],
  kingPlays: ["Excuse me, please.", "Allow me to push this one.", "My turn. Watch the edge.", "Let me lean on this one."],
  winning: ["The ring is ours.", "Nearly there. Keep your feet under you.", "We have the better footing. Keep it.", "One more step and they're at the edge."],
  losing: ["We're near the edge. I've been here before.", "We're behind. One push might turn it.", "We took a hit. Set your feet.", "This part is hard. We'll stand our ground."],
  spent: ["My arms are done. The rest is yours.", "No charges left. I trust your footing.", "I've used every push. Go on.", "I'm out of pushes. Your moves now."],
  lastStand: ["Stand back! Nobody passes me.", "I'm staying here!", "Behind me! I'll hold the edge!", "Go! I'm not moving an inch."],
  lastWords: ["One more… push… please.", "Tell them I bowed on the way out.", "Go on. I'll keep your place in the ring."],
  rise: ["Excuse me. I'm not done.", "I'm up again. So is the match.", "I'm back in the ring one last time, for you."],
  blizzard: [
    "Our queen kept her balance in that storm!",
    "All are frozen but our queen. She's ready.",
    "Ice on everything, but the queen can move!",
    "That storm couldn't budge our queen.",
  ],
  blizzardKing: ["All frozen! Only our king can move, for now.", "The storm missed the king alone. Watch his footing.", "We're iced in. Only the king moves.", "Only the king is free. Small steps."],
  blizzardOne: ["The storm missed one piece. Use it well!", "All frozen but one, for now. Move it with care.", "One of ours pushed out of the ice!", "Only one piece moves. The cracked ice goes next."],
  thaw: ["The ice is cracking! More of ours can move.", "It's melting! Some can move again.", "Some of ours are free. The rest soon.", "The ice gives way! Back in the ring.", "It's melting! More can move."],
  thawed: ["The ice is gone. Back on your feet, all!", "It all melted! Every piece can move again.", "The storm is over. I can feel my toes!"],
  funhouse: ["Upside down? I kept my feet.", "That clown moved our piece! We'll fix it.", "He moved for us? Fine. We'll push on from here.", "Silly tricks. Hold your ground."],
  showdown: ["We must take a duel. Pick the right one!", "At least one duel is a trap. Choose well!", "Our next move is a duel. Choose well!"],
  fullMoon: ["The moon made him stronger. Every move counts now!", "He pushes almost as hard as I do now. Be careful!", "The moon woke him up. He plays his very best now!", "The moon is on his side. We'll hold our ground."],
  mateThreat: ["Mate is near! Cover the king.", "It threatens mate. Look again!", "They're at the edge. Guard the king!"],
  queenLost: ["Our queen is out. Fight on!", "The queen! They'll hear from me.", "They took our queen. Stand firm."],
  queenWon: ["Their queen is out!", "Their queen left the ring!", "Down goes the queen. Push on!"],
  foeIntro: ["This one feels like a wall. I don't like it.", "Careful. My feet are sliding, and he hasn't moved.", "I can't push this one for you. Trust your own moves."],
  foeBlocked: ["My push… it went right through him!", "Nothing. He never even leaned.", "I can't move him. This match is yours alone."],
  fireTile: [
    "That tile is hot! Don't stand there for too long!",
    "That square is burning! Step off soon.",
    "Hot ground! Move before it flares up.",
    "There's fire under your feet. Move soon!",
  ],
  dough: ["Flatten it before it rises!", "Stomp on it before it grows!", "Press it flat before it rises."],
  shotQueen: ["He's aiming down our queen's file. Put a piece in front!", "His rifle's on our queen. Put a pawn in his way!", "He's locked on! Block the line to our queen!"],
  shotRook: ["He's aiming down our rook's file. Put a piece in front!", "His rifle's on our rook. Put a pawn in his way!", "He's locked on! Block the line to our rook!"],
  rushAsk: ["Put every piece back where it started. Hurry!", "Every piece back on its own square. Quickly!", "You saw the board. Put it back, fast!"],
  rushWell: ["Well remembered!", "Every piece is home. Thank you!", "Sharp eyes! The ring is in order again."],
  ballNo: ["The Crystal Ball can't be used now.", "The Crystal Ball is resting now.", "No ball today. Watch the board."],
  // Answers to a boss's powers (champion-reacts.ts), each true of every power of its kind.
  tricked: [
    "That is not in the rules.",
    "Please don't do that again.",
    "I bowed to you, and you do this?",
    "In my ring, we'd call that a foul.",
    "I'm still smiling. I'm not happy.",
    "No manners at all.",
  ],
  hurt: [
    "Ouch. I felt that one.",
    "I'll save a push for that.",
    "That was a friend of mine.",
    "They'll be getting both palms for that.",
    "One down. Everyone else, dig in.",
    "I'm calm. My palms are not.",
  ],
  rushed: [
    "My longest match took six seconds.",
    "Quick is fine. Keep your balance.",
    "Don't let the clock push you.",
    "Fast hands, steady feet.",
    "Breathe once, then go.",
    "I can push a clock too, you know.",
  ],
  stuck: [
    "Standing still is half my job.",
    "Can't be moved? I call that talent.",
    "Good stance. Keep it for now.",
    "Stay put. The rest of us will push.",
    "I once stood still for a whole parade.",
    "Hold your ground. It won't last.",
  ],
  closed: [
    "I'm used to a small ring.",
    "I was just about to stand there.",
    "Less room for them, too.",
    "Fine. We'll go around, politely.",
    "Watch the edges. There are more now.",
    "A smaller ring makes a better match.",
  ],
  aimed: [
    "I know that look. Brace yourself.",
    "It's winding up. Feet wide!",
    "Something is coming. I felt the floor.",
    "Here comes trouble. Knees bent.",
    "I saw that. I see most things.",
    "It's planning a push of its own.",
  ],
  stronger: [
    "Good. I like a fair match.",
    "Stronger? It still has to stand up.",
    "Tall things tip over nicely.",
    "It leveled up. I'll use both hands.",
    "Then I'll lean a little harder.",
    "I've moved a parked truck. We're fine.",
  ],
  shrugged: [
    "Did somebody push me?",
    "Still standing. It's what I do.",
    "Thank you for trying.",
    "My feet never moved.",
    "A nice breeze. Very refreshing.",
    "Not even a wobble.",
  ],
  // Cheering you on, a step at a time.
  ahead: [
    "We're ahead. Stay on your toes!",
    "That's how you win a match.",
    "They took a step back. I saw it.",
    "You have excellent balance.",
    "I'd clap, but my hands are busy.",
    "One more push like that!",
  ],
  streak: [
    "Step, step, step. Great footwork.",
    "Nobody is pushing you around today.",
    "You could teach a class in this.",
    "I'm taking notes. Please go on.",
    "Your feet haven't slipped once!",
  ],
  thin: [
    "There's so much room in the ring now.",
    "Not many left to push. Too bad.",
    "I can count them on one hand. Almost.",
    "They keep stepping out. Keep it up!",
    "It must be lonely over there.",
  ],
  nearly: [
    "Their heels are on the rope. Push!",
    "One more step and it's over.",
    "Finish it well. Then we bow.",
    "Almost there. Don't lean too far.",
    "I'm getting my victory stomp ready.",
    "Stay calm. The edge is right there.",
  ],
};

/** For one power of one boss, by its moment (king-power-lines.ts has the God King's): at least one for every boss once there are any. */
export const SUMO_POWER_LINES: PowerLines = {
  // Ginger
  freeze: ["A cookie froze us. I'll need a minute."],
  // Boingo
  pie: ["Pie in the ring? Somebody get a mop."],
  // Grex
  spark: ["Please don't light those near my hair."],
  // Hollow
  dark: ["I can push with my eyes closed."],
  // Big Boy
  block: ["Toys on the floor. I'm barefoot!"],
  // Sawyer
  boardsaw: ["You cut my ring in half?"],
  // Wrangler
  drag: ["Pulling? I'm more of a pusher."],
  // Alfil
  slam: ["Good stomp. Mine has better form."],
  // Chub & Chirp
  hop: ["A rabbit jumped over me. Great form."],
  // Smudgy
  repaint: ["Nice paint. I do my own, thanks."],
  // Moo & Moon
  moonbeam: ["A push from the moon. I'm impressed."],
  // Puddles
  plantMany: ["Flowers in the ring? I'll step around."],
  // Babur
  place: ["A balloon can't be pushed. I've tried."],
  // Folio
  fold: ["Folded in half. That takes practice."],
  // Timber
  gnaw: ["Please don't chew on my teammates."],
  // Dash
  slap: ["That's a slap? Let me show you one."],
  // Don Dough
  doughRise: ["That bread is ready to wrestle."],
  // Chandy
  shields: ["A shield is just a wall with handles."],
  // Birdie
  trainSmash: ["I'd like a rematch with that train."],
  // Bramble
  comb: ["Sticky floor. Good grip, bad idea."],
  // The Stranger
  gravity: ["Now that is a pull. Dig in!"],
  // The Abominable Snowman
  snowball: ["Cold! I'm not wearing a shirt."],
  // Santa
  sleigh: ["He skipped the bow and the front door."],
  // The Hidden Boss
  bullet: ["Short clock. Short matches suit me."],
};
