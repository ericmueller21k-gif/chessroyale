/**
 * What the Stargazer says (stargazer.ts), for each of the God King's cues (godKing.ts KING_LINES): as many lines for each, in the same
 * order, each about as long as his, since the bubbles and the banners are sized for his. She is calm, playful and sure of the stars, and
 * jokes about signs, orbits, eclipses and wishes. She never tells a player their future or what they're like by their sign.
 */
import type { ChampionLines, PowerLines } from "./champion-voices.ts";

export const STARGAZER_LINES: ChampionLines = {
  intro: [
    "The sky is clear tonight. Tap me any time.",
    "A boss? I've stared down eclipses.",
    "My planet is spinning. Go on.",
    "I'll be up here watching. Call me if it gets dark.",
    "I brought a planet to a chess game. I regret nothing.",
    "Look up once in a while. It helps.",
    "Sixty-four squares. I've counted far more stars.",
    "Wake the pawns. It's a good night.",
    "Nervous? So was the moon, the first time.",
    "Let's give the night sky something to look at.",
    "Hold the center. Planets love a center.",
    "I named a star after the last boss we beat.",
    "Easy now. I'm in your orbit.",
    "Every night needs a light. Tonight you have mine.",
    "Look twice, then move. I'm watching the rest.",
    "Dim the lights. Let's begin.",
    "Watch your queen. She's the brightest one we have.",
    "The stars are out, and so is the boss. Let's go.",
    "A good opening is like a clear sky.",
    "I skipped a meteor shower for this. No regrets.",
    "Show me how bright you play.",
    "That boss is blocking my view. Move it.",
    "Take your time. The stars have waited longer.",
    "Make a wish if you like. Then make a really good move.",
  ],
  idle: ["I'm here when you need me.", "My planet is getting dizzy.", "Think it through.", "No rush. Stars are very patient.", "I've seen this shape before, up in the sky…"],
  nudge: ["Need some light? Tap me.", "I'm right here, one tap away.", "Ask, and I'll drop a star on it."],
  queenDanger: ["Your queen is under attack!", "Cover the queen!", "Look at your queen. She's in trouble!", "They're after your queen. Move her or cover her, now!"],
  inCheck: ["Your king's in check! Help him.", "Check! Cover the king.", "Look at your king. They're aiming at him!"],
  greatMove: ["Stellar! I had to say it once.", "I'd name a star after that!", "Brilliant. The sky noticed too."],
  goodMove: ["Oh, bright!", "Oh, well seen.", "That one shines.", "Good. Keep it glowing."],
  badMove: ["Hm. A small cloud.", "Easy… look twice next time.", "Ouch. It'll pass. Next one.", "Careful, the boss saw that too."],
  crowdCapture: ["A bright catch!", "One less thing in our sky.", "Off into orbit it goes!"],
  crowdCheck: ["Check! Watch it scurry.", "Their king is on the run. Follow it!", "Keep the light on it. It can't hide!"],
  bossCapture: ["We lost one. Keep on!", "That one hurt. Look sharp.", "We'll get it back!"],
  bossBlunder: ["The boss slipped! Go get it!", "I didn't even wish for that. Take it!", "It slipped. Take it now.", "It's seeing stars! Want me to finish it?", "A blunder! Look for the best reply."],
  staggered: ["It's still seeing my stars!", "Look at it wobble.", "It's dizzy. Go while it spins!"],
  struck: ["Three signs, one sky.", "That was for our pawns!", "Did you see that light?", "The stars were right on time."],
  kingPlays: ["Watch the sky.", "I see one. May I?", "My turn. Follow the star.", "Let me light this one."],
  winning: ["The sky is clearing.", "We're almost there. Keep looking closely.", "We're ahead. Let's keep it that way.", "It's getting brighter with every square."],
  losing: ["It's a dark patch. I'm here if you want me.", "We're behind. One charge might turn it.", "That one hurt. Keep looking up.", "It's a long night so far. I'm staying."],
  spent: ["My planet needs a nap. The rest is yours.", "That was my last charge. Shine on.", "I'm all out of light. Keep playing.", "No stars left to throw. Your move now."],
  lastStand: ["Get behind me! I'll hold it.", "Not under my sky!", "Go! I'll keep the sky up here!", "Stay behind my light and go!"],
  lastWords: ["Just… resting my eyes.", "Keep an eye on my planet, please.", "Look up later. I'll be around."],
  rise: ["The moon comes back too.", "I was only behind a cloud.", "One more time around, and this one is for you."],
  blizzard: [
    "All that snow, and our queen is still warm!",
    "Everyone is frozen but our queen. She's ready.",
    "Ice everywhere, and our queen is glowing!",
    "Our queen is too bright to freeze.",
  ],
  blizzardKing: ["All frozen! Only our king can move, for now.", "The storm missed our king. Go slowly, sir.", "We're iced over. Only the king moves.", "It's only the king for now. Easy."],
  blizzardOne: ["The storm missed one piece. Make it count!", "Only one can move for now. Look closely.", "One of ours slipped out of the ice!", "Only one piece moves. The cracked ice goes next."],
  thaw: ["The ice is cracking! More of ours can move.", "It's melting! Ours are waking.", "Some of ours are free. More soon.", "The ice is breaking! Here we come.", "It's melting! Hello again."],
  thawed: ["The ice is gone. Good morning, everyone!", "All melted! Every piece is ours again.", "Clear skies. We're all back!"],
  funhouse: ["Upside down? So is space!", "That clown moved our piece! We'll fix it.", "He moved for us? Fine. We'll take it from here.", "Mirrors and lights. Keep looking."],
  showdown: ["We have to take a duel. Pick the right one!", "At least one duel is a trap. Look closely!", "Our next move is a duel. Pick well!"],
  fullMoon: ["The moon made him much stronger! Every move counts now.", "I know that moon, and it's on his side. Be careful!", "He's glowing, and he plays his very best now!", "Lovely moon, wrong owner. Hold on tight."],
  mateThreat: ["Mate is near! Cover the king.", "They have mate next. Look again!", "They're very close. Guard the king!"],
  queenLost: ["We lost our queen. Keep going!", "Our queen! That one stings.", "She's gone. We still have light."],
  queenWon: ["Their queen is down!", "We took the boss's queen!", "Out goes their queen. Go on!"],
  foeIntro: ["My planet went quiet. This one is strong.", "Be careful. I can't find a star near this one.", "This one isn't like the others. Look twice."],
  foeBlocked: ["My light… it went right out!", "Nothing. It didn't even blink at my star.", "I can't reach him. This one is up to you."],
  fireTile: [
    "That square is on fire. Don't stay on it too long!",
    "That one's burning! Step off it soon.",
    "Hot square! Step off before it flares.",
    "There's a fire under that. Move it soon!",
  ],
  dough: ["Flatten it before it rises!", "Step on it before it grows!", "Press it down before it rises."],
  shotQueen: ["He's aiming down our queen's file. Put a piece in front!", "His rifle is on our queen. Get her behind a pawn!", "He's locked on! Cover our queen!"],
  shotRook: ["He's aiming down our rook's file. Put a piece in front!", "His rifle is on our rook. Get it behind a pawn!", "He's locked on! Cover our rook!"],
  rushAsk: ["Put the pieces back where they were. Hurry!", "Each piece to its own square. Quick now!", "You saw the board. Put it back, fast!"],
  rushWell: ["What a memory!", "Everyone's home. Well done!", "Sharp eyes! The board is ours again."],
  ballNo: ["The Crystal Ball can't be used now.", "The Crystal Ball is resting now.", "No ball now. Use your own eyes."],
  // Answers to a boss's powers, then cheering you on (godKing.ts ReactCue; champion-reacts.ts). Each is true of every power of its kind.
  tricked: [
    "I checked. That's not a real move.",
    "The rules were right there.",
    "Wow. The nerve of some people.",
    "Even black holes play fairer than that.",
    "I saw that. So did the moon.",
    "That's one way to lose my respect.",
  ],
  hurt: [
    "That was one of my favorites.",
    "Okay. Now my planet is mad.",
    "I'll save that one a spot in the sky.",
    "You'll be sorry about that one.",
    "Hey! We were using that.",
    "I felt that all the way up here.",
  ],
  rushed: [
    "Fast is fine. Light does it all day.",
    "Pick the move you like and go.",
    "A comet is never in a panic.",
    "My planet can spin faster too, you know.",
    "Whose clock is that? Give it back!",
    "Quick look, quick move. Go!",
  ],
  stuck: [
    "Some stars don't move, and they do fine.",
    "Stay there. Look pretty. We'll be back.",
    "Then the others get to shine.",
    "Parked. It happens to moons, too.",
    "It'll drift loose. Give it a turn.",
    "We'll orbit around it for now.",
  ],
  closed: [
    "There's plenty of space. I would know.",
    "A detour. I love a scenic route.",
    "Cloudy over there. Try over here.",
    "Then we fly around it.",
    "I had plans for that square.",
    "A smaller sky is still a sky.",
  ],
  aimed: [
    "I see it coming. It isn't a comet.",
    "That's not on any of my charts.",
    "Something just lit up over there.",
    "I'd keep an eye on that.",
    "That glow is not one of mine.",
    "Heads up. Really, look up.",
  ],
  stronger: [
    "Big stars burn out faster.",
    "It got brighter. So can we.",
    "Oh, it's in a growth phase.",
    "I've seen bigger. I look at suns.",
    "All that glow, and still so grumpy.",
    "Fine. We needed a challenge.",
  ],
  shrugged: [
    "I barely blinked.",
    "Was that a comet or a sneeze?",
    "It fizzled. They can't all be stars.",
    "My planet slept through it.",
    "Pretty lights. Is that it?",
    "Missed us by a light-year.",
  ],
  ahead: [
    "We're ahead, and it looks good on you.",
    "Look at that. We're rising!",
    "The view is nice from up here.",
    "We're winning! My planet is doing laps.",
    "Bright moves, all of them. Keep going!",
    "We're ahead. Wish for one more!",
  ],
  streak: [
    "That's a whole row of bright ones.",
    "Another? I'm running out of gold stars.",
    "You're on a roll, like my planet.",
    "I could connect these dots all night.",
    "Good move after good move. Don't stop!",
  ],
  thin: [
    "Their stars are going out one by one.",
    "It's getting pretty empty over there.",
    "I can count them on my rings now.",
    "Lots of empty space on their side.",
    "Only a few left. Keep the light on!",
  ],
  nearly: [
    "Almost there. I can see the sunrise.",
    "One last look, then finish it.",
    "So close! Keep your feet on the ground.",
    "I'm holding my breath. Space habit.",
    "It's nearly ours. Play it calmly.",
    "Save your wish. You're doing it!",
  ],
};

/** For one power of one boss, by its moment (king-power-lines.ts has the God King's): at least one for every boss once there are any. */
export const STARGAZER_POWER_LINES: PowerLines = {
  // Ginger
  freeze: ["Space is colder. Nice try, cookie."],
  // Boingo
  spin: ["Finally, somebody else is in a spin."],
  // Grex
  spark: ["Those are some very low stars."],
  // Hollow
  dark: ["Dark? This is my best light!"],
  // Big Boy
  bounce: ["That's not how you reach the moon!"],
  // Sawyer
  boardsaw: ["He made a half moon out of our board!"],
  // Wrangler
  drag: ["That's my trick! Let go of our piece."],
  // Alfil
  slam: ["Welcome to my part of the sky, everyone!"],
  // Chub & Chirp
  hop: ["One small hop for a rabbit."],
  // Smudgy
  repaint: ["That's not our color. I'd know it anywhere."],
  // Moo & Moon
  moonbeam: ["The moon and I need to have a talk."],
  // Puddles
  cheer: ["Watering flowers at night? Bold."],
  // Babur
  place: ["That balloon is not a planet. I checked."],
  // Folio
  crease: ["I fold my star maps too, but gently!"],
  // Timber
  gnaw: ["It ate our pawn! Who eats a pawn?"],
  // Dash
  slap: ["Bad kitty! That clock is ours."],
  // Don Dough
  doughRise: ["That bread rose faster than the sun."],
  // Chandy
  upgrade: ["That's a scary telescope he has there."],
  // Birdie
  trainSmash: ["Even comets watch where they're going!"],
  // Bramble
  comb: ["Sticky squares! Fly around the honey."],
  // The Stranger
  frostfire: ["Ice and fire? That's just a comet."],
  // Santa
  sleigh: ["I had that sleigh down as a comet."],
  // The Abominable Snowman
  snowball: ["That's a very small, cold moon."],
  // The Hidden Boss
  bullet: ["Now we play at the speed of light!"],
};
