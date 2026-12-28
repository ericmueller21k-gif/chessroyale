/**
 * What Reina says (reina.ts), for each of the God King's cues (godKing.ts KING_LINES): as many lines for each, in the same order, each
 * about as long as his, since the bubbles and the banners are sized for his. She is warm, bold and a little playful, and proud of
 * having been a pawn.
 */
import type { ChampionLines, PowerLines } from "./champion-voices.ts";

export const REINA_LINES: ChampionLines = {
  intro: [
    "I'm with you all the way. Tap me any time.",
    "A boss? I was a pawn. I've seen bigger.",
    "My wand is warm. Let's go!",
    "I'll be right here. Call me if you need magic.",
    "I walked the whole board to get here. Let's enjoy this.",
    "Chin up, everyone. We look wonderful.",
    "Sixty-four squares, and I've danced on every one.",
    "Be kind to your pawns. I was one.",
    "It's OK to be nervous. I was, at first.",
    "Let's give this crowd a night to remember.",
    "Hold the center and smile at the boss.",
    "I crossed seven squares to earn this crown.",
    "Deep breath. We've got this one.",
    "Everybody needs a queen. Tonight you have me!",
    "Look at the whole board first. I'll keep watch.",
    "Lights up, crowns on. Here we go!",
    "Protect your queen. We queens stick together.",
    "The pieces are ready, and so am I. Your move!",
    "A brave opening suits this crowd.",
    "I did my hair for this fight, so let's win it.",
    "Show me your best move!",
    "That boss is in my chair. Let's go get it.",
    "One square at a time. That's how I got here.",
    "Every pawn here could be a queen. Let's prove it.",
  ],
  idle: ["Say when you need me.", "My wand is getting bored.", "Trust your eyes.", "Take your time. I'll fix my crown.", "I know this one. I was a pawn in it once…"],
  nudge: ["Want some magic? Tap me.", "I'm right here next to you.", "Just ask, and I'll light it up."],
  queenDanger: ["They're after your queen!", "Save the queen!", "Look at your queen. She needs you!", "Your queen is in trouble. Move her or cover her, quick!"],
  inCheck: ["Your king's in check! Help him out.", "Check! Cover the king.", "Careful, they're aiming at your king!"],
  greatMove: ["Gorgeous! I wish I'd played it.", "Now that was a queen's move!", "Beautiful! The boss is blushing."],
  goodMove: ["Love that move!", "Oh, I like it.", "That's the spirit!", "Nice! Keep on going."],
  badMove: ["Oops. We'll fix it.", "Easy… look twice first.", "Ouch. Chin up, everyone.", "Careful, the boss liked that one."],
  crowdCapture: ["That's ours now!", "One less piece standing in our way.", "I'll put it with the rest!"],
  crowdCheck: ["Check! Make it dance.", "Their king is running. After him!", "Don't let up. They have nowhere left to go!"],
  bossCapture: ["We lost one. Chin up.", "It got one of ours. Eyes open.", "It'll pay for that!"],
  bossBlunder: ["The boss slipped! Go, go, go!", "Oh, a present for us! Take it!", "It tripped. Don't be shy!", "It's seeing stars! Want me to finish it?", "What a blunder! Find the best reply."],
  staggered: ["It's still seeing my stars!", "Look, it wobbles!", "It's dizzy. Strike while it spins!"],
  struck: ["That one had sparkle.", "How's that for a pawn?", "Right on the crown!", "File, rank and diagonal. All hit!"],
  kingPlays: ["Watch this one.", "May I have this move?", "My turn. This will be fun.", "Let me clean this one up."],
  winning: ["It's going so well!", "We're almost there. Keep your eyes open.", "We're ahead! Let's keep it that way.", "Every square is a step closer to the crown."],
  losing: ["Hard times. I'm here if you need me.", "We're behind. A little magic could turn it.", "That one stung. We're still here.", "The middle of the board is hard. I got through it."],
  spent: ["My wand is all out. You take it from here.", "That was my last charge. Go shine!", "I'm out of charges. I believe in you.", "My magic is gone. It's your turn now."],
  lastStand: ["Get behind me! I've got this one.", "Not on my board!", "Go on, I'll hold them off here!", "Run! I'll catch up with you."],
  lastWords: ["Win it… for the pawns…", "I started small. Look at me now.", "Keep walking. The last rank is close."],
  rise: ["I've been promoted before.", "Crown's back on. Where were we?", "One more time, and this one is for you."],
  blizzard: [
    "Our queen walked right through that storm!",
    "All frozen except our queen. That's my girl!",
    "Ice all over, and our queen didn't even shiver!",
    "It takes more than snow to stop a queen.",
  ],
  blizzardKing: ["All frozen! Only our king can move, for now.", "Only the king got away from the storm. Easy now, sir.", "We're iced in. Only the king can move.", "It's just the king for now. Go easy."],
  blizzardOne: ["The storm missed one of ours. Make it shine!", "Just one piece can move for now. Choose well.", "One of ours slipped out of the ice!", "Only one piece can move. The cracked ice goes next."],
  thaw: ["The ice is cracking! More of ours can move.", "It's melting! Ours are waking up.", "Some of ours are free. More are coming.", "The ice is breaking! Back we go.", "It's melting! Welcome back."],
  thawed: ["The ice is gone. Everybody dance!", "All melted! Every piece is ours again.", "The storm is over. We're all here!"],
  funhouse: ["Upside down? Hold your crown!", "That clown moved our piece! We'll fix it.", "He moved for us? How rude. We'll go on from here.", "It's only mirrors. Stay with me."],
  showdown: ["We have to take a duel. Pick the right one!", "At least one duel is a trap. Look close!", "Our next move is a duel. Pick a good one!"],
  fullMoon: ["The moon made him so much stronger! Every move counts now.", "He's almost as strong as I am tonight. Be careful!", "He's glowing, and he's playing his very best now!", "It's a pretty moon, but it's his. Hold on tight."],
  mateThreat: ["Mate is close! Cover the king.", "They have mate next. Look again!", "They're at the door. Guard the king!"],
  queenLost: ["We lost our queen. I'm still here.", "Our queen! They'll be sorry.", "She's gone. Any pawn can be the next."],
  queenWon: ["We got their queen!", "Their queen is all ours!", "Bye-bye, queen. Keep it going!"],
  foeIntro: ["Oh. This one is much stronger than it looks.", "Be careful. My wand went dim near this one.", "This one isn't like the others. Trust your eyes."],
  foeBlocked: ["My magic... it went right out!", "Nothing! It didn't even mess his hair.", "I can't touch him. You'll have to win this one."],
  fireTile: [
    "That square is on fire, so don't stay on it for long!",
    "That one's burning! Tiptoe off it.",
    "Hot, hot, hot! Step off before it flares.",
    "Fire under that piece. Move it soon!",
  ],
  dough: ["Flatten it before it rises!", "Step on it before it grows!", "Pat it down before it rises."],
  shotQueen: ["He's aiming down our queen's file. Put a piece in front!", "His rifle is on our queen. Hide her behind a pawn!", "He's locked on! Shield our queen!"],
  shotRook: ["He's aiming down our rook's file. Put a piece in front!", "His rifle is on our rook. Hide it behind a pawn!", "He's locked on! Shield our rook!"],
  rushAsk: ["Put all the pieces back where they were. Hurry!", "Everyone back to their own squares. Quick!", "You saw the board. Set it back, fast!"],
  rushWell: ["What a memory!", "All home again. Great job!", "Smart crowd! The board is ours again."],
  ballNo: ["The Crystal Ball can't be used now.", "The Crystal Ball is resting now.", "No ball now. Trust your own eyes."],
  // Answers to a boss's powers, then cheering you on (godKing.ts ReactCue; champion-reacts.ts). Each is true of every power of its kind.
  tricked: [
    "Excuse me! We saw that!",
    "Somebody skipped their manners class.",
    "Honey, that's not a move.",
    "No dessert for that boss tonight.",
    "I'm telling every pawn about this.",
    "Cute. Now do it fair and square.",
  ],
  hurt: [
    "Not my sweet one!",
    "Oh, now you've made me frown.",
    "Hey! That one could dance.",
    "Hold my crown.",
    "I'm saving that one a seat at the party.",
    "We don't do that here.",
  ],
  rushed: [
    "Don't let a clock boss you around.",
    "That clock and I are no longer friends.",
    "Quick feet, big smile!",
    "I do my best dancing in a hurry.",
    "First good idea you get, go with it.",
    "Who invited the clock?",
  ],
  stuck: [
    "Hold that pose! It suits you.",
    "We'll dance around you for now.",
    "Stay put. We'll keep your spot warm.",
    "I was a pawn. I know about waiting.",
    "Nobody puts our pieces in time-out!",
    "Cheer for the ones who can still move!",
  ],
  closed: [
    "Smaller dance floor. No problem!",
    "Somebody blocked off my runway!",
    "Pawns only get one lane. I managed.",
    "Squeeze in, everybody. It's cozy.",
    "Did anyone ask to redecorate?",
    "I've worn shoes tighter than this.",
  ],
  aimed: [
    "That is not a friendly sparkle.",
    "I don't like surprises I didn't plan.",
    "I know that look. It means trouble.",
    "Whatever that is, I didn't order it.",
    "Uh-oh. Eyes up, team!",
    "This is about to get messy.",
  ],
  stronger: [
    "Somebody got a makeover.",
    "I got promoted once too. I earned mine.",
    "Pawns have beaten bigger, and I should know.",
    "Oh, so we're showing off now?",
    "A bigger boss makes a better story.",
    "Is that supposed to help?",
  ],
  shrugged: [
    "Aww, nice try.",
    "My hair didn't even move.",
    "And the crowd goes... mild.",
    "Somebody give it a ribbon for trying.",
    "Well, that was adorable.",
    "Moving on, everybody!",
  ],
  ahead: [
    "Look at you go! We're ahead!",
    "That's how you do it! Another one?",
    "I knew I liked you. We're winning!",
    "The pawns are cheering!",
    "You make this look easy. Don't stop!",
    "Ahead, and with style. Keep it up!",
  ],
  streak: [
    "Wow, again? You're spoiling me.",
    "Another beauty! You're on a roll.",
    "Somebody came to win tonight!",
    "I'm running out of ways to clap.",
    "You haven't missed a step. Go on!",
  ],
  thin: [
    "Their side of the room is emptying out.",
    "Hardly anyone's left at its party.",
    "Their wall is full of holes. Go, pawns, go!",
    "They're running low. Stay on them!",
    "We've got them looking around for help.",
  ],
  nearly: [
    "Last dance, everyone. Make it good!",
    "One last step. I know this part!",
    "Don't rush it. You've got it.",
    "Get the confetti ready. Not yet, though!",
    "Save me a dance. Now finish it!",
    "I'm already proud of you. Now go finish it!",
  ],
};

/** For one power of one boss, by its moment (king-power-lines.ts has the God King's): at least one for every boss once there are any. */
export const REINA_POWER_LINES: PowerLines = {
  // Ginger
  freeze: ["Chilled by a cookie. Somebody get milk."],
  // Boingo
  pie: ["A pie in the face? Not the crown!"],
  // Grex
  candle: ["Fireworks, and we haven't even won yet!"],
  // Hollow
  dark: ["Who turned off my spotlight?"],
  // Big Boy
  bounce: ["Everybody off the trampoline, please!"],
  // Sawyer
  boardsaw: ["I walked that whole board, and you sawed it?"],
  // Wrangler
  drag: ["Hands off! Ask before you dance with us."],
  // Alfil
  slam: ["Don't look down, sweeties! You're flying!"],
  // Chub & Chirp
  hop: ["That rabbit just skipped the whole line!"],
  // Smudgy
  repaint: ["That is so not our piece's color."],
  // Moo & Moon
  moonbeam: ["That cow got the moon to do its work!"],
  // Puddles
  cheer: ["Flowers would have been a nicer gift."],
  // Babur
  place: ["Balloons? So it is a party!"],
  // Folio
  crease: ["You don't fold a dance floor!"],
  // Timber
  gnaw: ["It ate a pawn? This is personal now!"],
  // Dash
  slap: ["Kitty, give us our time back!"],
  // Don Dough
  doughRise: ["Bread got promoted. Now I've seen it all."],
  // Chandy
  upgrade: ["That rifle has more sparkle than my wand!"],
  // Birdie
  trainSmash: ["That bird needs to learn the brakes!"],
  // Bramble
  comb: ["These are new shoes. Go around the honey!"],
  // The Stranger
  frostfire: ["Cold, then hot? I'd send that soup back."],
  // Santa
  sleigh: ["Santa brought himself presents this year."],
  // The Abominable Snowman
  snowball: ["Snowball fight! Oh, it's on now."],
  // The Hidden Boss
  bullet: ["No time to fix my crown. Move, move!"],
};
