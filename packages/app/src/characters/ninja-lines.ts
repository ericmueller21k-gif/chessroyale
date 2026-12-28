/**
 * What the Ninja says (ninja.ts), for each of the God King's cues (godKing.ts KING_LINES): as many lines for each, in the same order,
 * each about as long as his, since the bubbles and the banners are sized for his. He is quiet and speaks in short, plain sentences.
 */
import type { ChampionLines, PowerLines } from "./champion-voices.ts";

export const NINJA_LINES: ChampionLines = {
  intro: [
    "I am in the shadows. Tap me when you need me.",
    "This boss has not noticed me yet.",
    "I am ready. Give the sign.",
    "I will watch in silence. Call me if it turns.",
    "I have crossed many rooftops to find this boss. Begin.",
    "Breathe slowly. The boss can hear fear.",
    "I have counted every square. None of them is safe for it.",
    "Move the pawns quietly. They matter.",
    "Fear makes noise. Let it go, then make your move.",
    "Nobody will hear us coming. They will hear us win.",
    "Take the center and keep your breathing slow.",
    "My nunchucks have met worse bosses than this.",
    "You are not alone. I am near.",
    "I do not work for crowds. Today I made an exception.",
    "Look twice before you move. I will watch behind you.",
    "The lanterns are out. We begin.",
    "Watch your queen closely. The boss is watching her too.",
    "The board is quiet now. It will not last long.",
    "A careful opening wins the night.",
    "I waited on the roof all day for this fight.",
    "Show me how quietly you win.",
    "This boss sleeps too well. We will wake it.",
    "Be patient, then be quick. Bosses fall that way.",
    "Tie your sash tightly. This will be a long night for it.",
  ],
  idle: ["I am here when you need me.", "My hands want something to do.", "Think in silence.", "Take your time. I can stand still.", "I have seen this position before, at night…"],
  nudge: ["Do you need me? Tap me.", "I am standing right behind you.", "Give the sign and I will strike."],
  queenDanger: ["Your queen is being hunted!", "Hide the queen!", "Look to your queen. She is in danger!", "They are closing in on your queen. Move her or cover her!"],
  inCheck: ["Your king is in check. Answer it.", "Check. Cover the king.", "Stay calm. Your king is under attack!"],
  greatMove: ["Perfect. I heard nothing at all.", "That move had no shadow.", "Excellent. The boss felt that."],
  goodMove: ["Clean work.", "A good step.", "I like this plan.", "Good. Stay close to it."],
  badMove: ["Hm. We will adapt.", "Slow down… it saw that one.", "That was costly. Breathe.", "Careful, the boss heard that step."],
  crowdCapture: ["Taken quietly.", "It has one less guard to post.", "It never made a sound."],
  crowdCheck: ["Check. Let it worry.", "Their king is running. Follow it.", "Stay on them. They have nowhere to hide."],
  bossCapture: ["We lost one. Go on.", "It strikes back. Stay alert.", "We will answer that."],
  bossBlunder: ["The boss slipped! Strike now!", "It left a door open. Go in!", "It lost its footing. Use it.", "It is dizzy. Shall I finish this?", "That was a mistake. Find the answer."],
  staggered: ["It still hears my nunchucks!", "See? It is swaying.", "It is dizzy. Strike while it sways!"],
  struck: ["It did not see that.", "That was for the crowd.", "It felt that one!", "Every one of those landed."],
  kingPlays: ["Watch my hands.", "I will take this one.", "My turn. Do not blink.", "Let me settle this one."],
  winning: ["The night is ours.", "We are nearly there. Do not get careless.", "We are ahead now. Stay quiet.", "Each square we take leaves it fewer exits."],
  losing: ["It is dark now. I work well in the dark.", "We are behind. One charge may turn it.", "That one hurt us. Keep your feet.", "This part is hard. We will get through."],
  spent: ["I have nothing left. The rest is yours.", "No charges left. I trust your eyes.", "I have used every charge. Go on.", "I must rest now. The moves are yours."],
  lastStand: ["Get behind me. This one is mine.", "Not while I breathe!", "Step back. I will hold them here!", "Go! I will stay and hold them."],
  lastWords: ["Finish… it… quietly.", "Tell them that I did not run.", "Go on. I will rest in the shadows."],
  rise: ["You did not hear me get up.", "I am up again. We go on.", "I rise one last time. I do it for you."],
  blizzard: [
    "Our queen walked through that storm untouched!",
    "All is frozen except our queen. She is ready.",
    "There is ice all around, but the queen is free!",
    "The cold never found our queen.",
  ],
  blizzardKing: ["All is frozen. Only our king can move, for now.", "The storm missed the king alone. Step with care.", "The ice has us all. Only the king is free.", "Only the king is free. Go slowly."],
  blizzardOne: ["The storm missed one piece. Use it with care!", "All but one are frozen, for now. Choose well.", "One of ours slipped out of the ice!", "Only one piece can move. The cracked ice breaks next."],
  thaw: ["I hear the ice crack! More of ours can move.", "It is melting. Our pieces wake.", "Some of ours are free. The rest will follow.", "The ice breaks. Return to the fight.", "It melts. Our pieces return."],
  thawed: ["The ice is gone. Everyone, move with me!", "It has melted. Every piece is ours again.", "The storm is over. We are whole again."],
  funhouse: ["Upside down? I train like that.", "That clown moved our piece. We will fix it.", "He moved for us? Fine. We will go on from there.", "I know these tricks. Stay where you are."],
  showdown: ["We must take a duel. Choose the right one!", "At least one duel is a trap. Look closely!", "Our next move is a duel. Find the best one!"],
  fullMoon: ["The moon has made him stronger. Every move matters now.", "I feel his strength, and it is close to mine. Be careful!", "The moon woke him fully. He plays his very best now!", "The moon hides nothing. We will get through this."],
  mateThreat: ["Mate is close! Cover the king.", "It threatens mate. Look closely!", "It is at the gate. Protect the king!"],
  queenLost: ["Our queen is gone. Fight on.", "The queen. They will answer for it.", "They took our queen. Stay steady."],
  queenWon: ["Their queen is gone!", "I saw it. Their queen is ours!", "Their queen is down. Move on!"],
  foeIntro: ["I cannot hear this one breathe. That worries me.", "Be careful. My hands feel slow and heavy near this one.", "This is no ordinary boss. Trust your own eyes."],
  foeBlocked: ["My strike... it went through him!", "Nothing. He did not even turn around.", "I cannot touch him. This fight is yours alone."],
  fireTile: [
    "That tile is burning. Do not stay on it for long!",
    "That square is hot! Step lightly.",
    "The ground burns. Go before it flares.",
    "Fire is under that piece. Move it soon!",
  ],
  dough: ["Flatten it before it rises!", "Step on it before it grows!", "Press it down before it rises."],
  shotQueen: ["He is aiming down our queen's file. Put a piece in front!", "His rifle is on our queen. Hide her behind a pawn!", "He has locked on. Block the line to our queen!"],
  shotRook: ["He is aiming down our rook's file. Put a piece in front!", "His rifle is on our rook. Hide it behind a pawn!", "He has locked on. Block the line to our rook!"],
  rushAsk: ["Put the pieces back where they were. Be quick!", "Each piece to its own square. Quickly!", "You saw the board. Put it back, fast!"],
  rushWell: ["You remember well.", "Every piece is home. Good work.", "You have sharp eyes. The board is ours again."],
  ballNo: ["The Crystal Ball cannot be used now.", "The Crystal Ball is dark for now.", "No ball now. Watch the board."],
  // Answers to a boss's powers, then cheering you on (godKing.ts ReactCue; champion-reacts.ts). Each is true of every power of its kind.
  tricked: [
    "I saw that. I see all.",
    "Sneaking is my job. Get your own.",
    "That was sneaky. I am jealous.",
    "It forgot to bow before cheating.",
    "Shameful. And the footwork was bad.",
    "My teacher would have sent it home.",
  ],
  hurt: [
    "One breath. Go on.",
    "That one never made a noise.",
    "I am calm. I am very calm.",
    "Noted. In ink.",
    "I lent that one my best rope.",
    "My list grows longer.",
  ],
  rushed: [
    "Clocks are loud. I never liked them.",
    "I once hid in a clock. I know its tricks.",
    "Be quick. Be quiet.",
    "Fast is fine. Do not be loud.",
    "My heart is slow. My hands are fast.",
    "I can silence that clock.",
  ],
  stuck: [
    "Standing still is also a skill.",
    "Blend in. It will pass.",
    "Stay very still. You are doing well.",
    "I once spent three days inside a vase.",
    "The others will move for all of us.",
    "If you cannot move, at least look scary.",
  ],
  closed: [
    "I usually take the roof anyway.",
    "We will fit. Breathe in.",
    "I climb walls for fun.",
    "Step where it is not looking.",
    "As a trap, I give it six out of ten.",
    "I have crossed worse on my tiptoes.",
  ],
  aimed: [
    "It is planning something. Loudly.",
    "A good trap is secret. We can see this one.",
    "My eyes are on it. Both of them.",
    "Trouble has heavy feet. I hear it coming.",
    "Stay light on your feet.",
    "I already picked my hiding place.",
  ],
  stronger: [
    "Big things are easy to sneak up on.",
    "It grows. I have also been stretching.",
    "The waterfall I fought was tougher.",
    "It needed help to face us. Good.",
    "Then I will hit it more times.",
    "My hands are not worried.",
  ],
  shrugged: [
    "I did not flinch.",
    "It worked so hard on that one.",
    "I have seen scarier laundry.",
    "We are still here. It seems confused.",
    "Practice more. Come back.",
    "Nobody clap for that.",
  ],
  ahead: [
    "We are winning. Whisper it.",
    "That was clean. Do it again.",
    "That was quiet and perfect.",
    "I nodded. Did you see?",
    "The boss is counting its pieces again.",
    "You would make a fine ninja.",
  ],
  streak: [
    "Every step lands. Do not look down.",
    "You move like someone I trained.",
    "I have stopped worrying.",
    "The boss has not kept up. Go on.",
    "My foot is tapping. That is rare.",
  ],
  thin: [
    "Its walls have few guards left.",
    "I can hear how empty it is there.",
    "Soon there will be nobody left to hide from.",
    "They keep leaving. Show them out.",
    "Few remain. Even my shadow is relaxing.",
  ],
  nearly: [
    "One more door, and we are inside.",
    "Almost done. Stay quiet to the end.",
    "Slow breath, then finish it.",
    "It wants a way out. I locked them all.",
    "I have prepared one very small cheer.",
    "After this, I will teach you the smoke bomb.",
  ],
};

/** For one power of one boss, by its moment (king-power-lines.ts has the God King's): at least one for every boss once there are any. */
export const NINJA_POWER_LINES: PowerLines = {
  // Ginger
  freeze: ["A cookie with ice powers. I was not told."],
  // Boingo
  pie: ["I dodged the pie. Our piece did not."],
  // Grex
  candle: ["Fireworks. The loudest weapon there is."],
  // Hollow
  dark: ["It made the dark. The dark is my house."],
  // Big Boy
  bounce: ["Our pieces are bouncing. Land quietly!"],
  // Sawyer
  boardsaw: ["It cut the board in two. The noise alone!"],
  // Wrangler
  drag: ["My knots are better than that."],
  // Alfil
  slam: ["Our pieces are up there. Wave to them."],
  // Chub & Chirp
  hop: ["A rabbit hopped past, and I heard nothing."],
  // Smudgy
  repaint: ["It changed our piece's clothes. A classic."],
  // Moo & Moon
  moonbeam: ["Moonlight is a ninja's worst enemy."],
  // Puddles
  cheer: ["Soldiers hid in the flower bed. Clever."],
  // Babur
  place: ["One needle would settle this."],
  // Folio
  crease: ["I fold paper cranes. That was a bad fold."],
  // Timber
  gnaw: ["It ate our pawn, and it chewed loudly."],
  // Dash
  slap: ["It stole time. I only steal scrolls."],
  // Don Dough
  doughRise: ["The bread was pretending to be asleep."],
  // Chandy
  upgrade: ["A bigger rifle is a louder rifle."],
  // Birdie
  trainSmash: ["How did we not hear a train coming?"],
  // Bramble
  comb: ["A trap that smells good. Step around it."],
  // The Stranger
  frostfire: ["Frost and fire on one blade. I want one."],
  // Santa
  sleigh: ["He uses chimneys. I have studied him."],
  // The Abominable Snowman
  snowball: ["A snowball. My throwing stars feel silly."],
  // The Hidden Boss
  bullet: ["Little time is left. Be swift and light."],
};
