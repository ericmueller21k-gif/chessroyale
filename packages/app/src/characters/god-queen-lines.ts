/**
 * What the God Queen says (god-queen.ts), for each of the God King's cues (godKing.ts KING_LINES): as many lines for each, in the same
 * order, each about as long as his, since the bubbles and the banners are sized for his. She is as royal as he is, in her own words.
 * She never sounds like the queen on the board: that one is always "the queen piece", or plainly the boss's.
 */
import type { ChampionLines, PowerLines } from "./champion-voices.ts";

export const GOD_QUEEN_LINES: ChampionLines = {
  intro: [
    "My sword is yours. Tap me when you need it.",
    "A boss? I have humbled bigger ones.",
    "I am armed and ready. Call me.",
    "I'll watch from here. Call if they press you.",
    "That throne was never this boss's to keep. Let's reclaim it.",
    "Chin up. My crown bows to no beast.",
    "I count sixty-four squares, and I want every one back.",
    "Send the pawns first. They start it all.",
    "Fear only wins when you move in a hurry. Breathe.",
    "The bards are listening. Give them a good song.",
    "Keep the center, and keep your head.",
    "This sword has outlasted every boss so far.",
    "Take heart. I am beside you.",
    "You asked for a champion, and here I am. Begin.",
    "Think it through, then move. I have your back.",
    "Open the gates. We ride out.",
    "Keep your queen piece safe. I'd trade my crown for her.",
    "The pieces are in place. Let us begin.",
    "Open well and the rest follows.",
    "I left a royal banquet for this fight.",
    "Show me how you would rule.",
    "Something is on my throne. Remove it.",
    "Stay patient. Every boss slips in the end.",
    "Raise the banners. We decide how this one ends.",
  ],
  idle: ["I'm here when you want me.", "My sword wants some work.", "Think like a ruler.", "No rush. Well, a small rush.", "This position reminds me of an old war…"],
  nudge: ["Want my help? Tap me.", "I'm standing by. Call on me.", "Give the order and I'll strike."],
  queenDanger: ["Your queen piece is under attack!", "Queen piece at risk!", "Watch the queen piece. She's in danger!", "They want your queen piece. Move her or block the way!"],
  inCheck: ["Your king is in check! See to it.", "Check! Cover your king.", "Careful, they have your king in check!"],
  greatMove: ["Superb! I'd have played that.", "That move earned a crown!", "Brilliant. The boss went pale."],
  goodMove: ["Well played!", "I like that.", "That's a good plan.", "Good. Keep pushing them."],
  badMove: ["We can fix that.", "Careful… don't feed it.", "That stung. Now regroup.", "Careful, the boss enjoyed that."],
  crowdCapture: ["I'll take that!", "That piece won't trouble us now.", "Off the board with it!"],
  crowdCheck: ["Check! Let it sweat.", "Their king has to run. After it!", "Don't let up now. They're cornered!"],
  bossCapture: ["We can survive that.", "It has teeth. Stay alert.", "Make it pay for that!"],
  bossBlunder: ["The boss blundered! Go now!", "It left us a present. Take it!", "It made a mistake. Use it.", "It's shaken! Should I finish it?", "A blunder! Look for the best reply."],
  staggered: ["It can still feel my last strike!", "Look, it's dizzy.", "It's unsteady. Hit it while it sways!"],
  struck: ["That shook it well.", "Meet my sword, tyrant!", "That's for my crowd!", "My sword landed where I aimed."],
  kingPlays: ["Allow me to help.", "I'll handle this one.", "My turn. Watch closely.", "Let me settle things."],
  winning: ["We have the lead.", "We're nearly there. Finish it with care.", "We're on top now. Let's stay there.", "The boss has less room every move."],
  losing: ["It looks grim. I'm here if you call.", "We're behind. A charge could fix that.", "They hurt us there. Hold on.", "This is a rough stretch. We will outlast it."],
  spent: ["I've given all I have. The rest is yours.", "No charges left. I trust your moves.", "I've used every charge. Fight on.", "I have to rest now. You have the board."],
  lastStand: ["Get behind me! I'll take this.", "Not while I'm here!", "Go back. I'll hold them here!", "Move! I'll stop them myself."],
  lastWords: ["Win… this… for me.", "Tell them I stood to the end.", "Carry on. You can win without me."],
  rise: ["It takes more to keep me down.", "I'm back up. We fight on.", "I can rise once more, and it's for you."],
  blizzard: [
    "Our queen piece came through the storm unharmed!",
    "Everything froze except our queen piece. Use her.",
    "There's ice on all but the queen piece. Move her!",
    "The storm never reached our queen piece.",
  ],
  blizzardKing: ["All frozen! For now, only our king can move.", "Only our king escaped the storm. Walk him carefully.", "Ice on everyone except our king.", "Our king is the only one free. Easy."],
  blizzardOne: ["One piece escaped the storm. Use it wisely!", "Only one of ours is free for now. Move it.", "One of our pieces shook off the ice!", "We have one free piece. The cracked ice goes next."],
  thaw: ["The ice is breaking! More pieces can move.", "It's melting! Our side can move.", "Some are free now. The rest will follow.", "The ice gave way! Back to the battle.", "Warmth at last! We're moving."],
  thawed: ["The ice is gone. Everyone, back to work!", "All thawed! Every piece can move again.", "The storm is over. We're whole again!"],
  funhouse: ["Upside down? Pay it no mind!", "The clown moved for us! We'll repair it.", "He took our turn? Fine. The next one is ours.", "It's only lights and noise! Stay calm."],
  showdown: ["We have to accept a duel. Pick a good one!", "Beware! At least one duel is a trap.", "A duel is our next move. Choose with care!"],
  fullMoon: ["The moon is making him stronger! Weigh every move now.", "His power is almost a match for mine. Be very careful!", "The moon has him at full power. This is his very best!", "The moonlight will pass. Stay steady until it does."],
  mateThreat: ["Mate is coming! Cover the king.", "It wants mate next. Look again!", "They're at the gate. Protect your king!"],
  queenLost: ["Our queen piece is gone. Fight on!", "Our queen piece! They'll pay.", "They took our queen piece. I'm still here."],
  queenWon: ["Their queen is ours!", "We took the boss's queen!", "Their queen is off the board!"],
  foeIntro: ["There is an old and terrible power in this foe.", "Be careful. My sword burns low in front of this one.", "I have never met a boss like this. Trust yourself."],
  foeBlocked: ["My strike... it never reached him!", "Nothing! He didn't feel it at all.", "I can't touch him. You must win this one alone."],
  fireTile: [
    "That tile is on fire, so don't keep a piece there!",
    "That square is burning! Move on soon.",
    "The floor is hot! Go before it flares.",
    "Watch the fire there. Don't stay!",
  ],
  dough: ["Flatten it before it rises!", "Step on it before it grows!", "Press it down before it swells."],
  shotQueen: ["He's aiming at our queen piece. Put something in front of her!", "His rifle is on our queen piece. Get her behind a pawn!", "Lock-on! Block his line to our queen piece!"],
  shotRook: ["He's aiming at our rook. Put another piece in front of it!", "His rifle is on our rook. Get it behind a pawn!", "Lock-on! Block his line to our rook!"],
  rushAsk: ["Put every piece back where it was standing. Quick!", "Each piece goes back to its own square. Hurry!", "You remember the board. Put it back, fast!"],
  rushWell: ["What a memory!", "They're all home. Well done!", "Good eyes! The board is back in order."],
  ballNo: ["The Crystal Ball won't work right now.", "The Crystal Ball is dark for now.", "The ball is blank. Trust yourself."],
  // Answers to a boss's powers (champion-reacts.ts), each true of every power of its kind.
  tricked: [
    "Who allowed that? I did not.",
    "I have banished people for less than that.",
    "That is not how we do things here.",
    "I keep a dungeon for cheaters.",
    "That was illegal. I wrote the laws.",
    "I saw that. So did the whole realm.",
  ],
  hurt: [
    "Someone will kneel.",
    "I knew that soldier's mother.",
    "They will answer to me for that.",
    "How dare they!",
    "I was saving that one for the parade.",
    "Now it's personal.",
  ],
  rushed: [
    "A ruler sets the pace, so set it.",
    "I once made an entire army wait for my tea.",
    "Nobody hurries me.",
    "Of all the petty tricks. A clock!",
    "I've ignored louder things than a clock.",
    "Be quick, but be graceful.",
  ],
  stuck: [
    "I did not order anyone to halt!",
    "The rest of you, step forward.",
    "Release them. I won't ask again.",
    "Let's call it a rest, and work around it.",
    "They'll come back furious. Good.",
    "This is still shorter than a royal dinner.",
  ],
  closed: [
    "Who put that in my way?",
    "This land is mine. I have papers.",
    "I never take detours. Fine, just once.",
    "My floor plan did not include this.",
    "I'll want all of that back.",
    "They can't close the whole board.",
  ],
  aimed: [
    "The boss looks pleased. I hate that.",
    "I know a plot when I see one. That's one.",
    "My eyebrow just went up. Be careful.",
    "Whatever that is, I did not invite it.",
    "I don't trust that.",
    "We still have time. Use it well.",
  ],
  stronger: [
    "They needed extra help. How telling.",
    "Let them have it. They'll need it.",
    "That only makes my story better.",
    "Is that meant to impress me?",
    "Good. I was starting to feel sorry for it.",
    "It still has to face us.",
  ],
  shrugged: [
    "Do try harder.",
    "My jester has a better act than that.",
    "Not even my crown moved.",
    "And they practiced that for weeks.",
    "Oh, were you finished?",
    "Good. Back to business.",
  ],
  // Cheering you on, a step at a time.
  ahead: [
    "Ahead, and in fine style!",
    "That's how you run a kingdom!",
    "I'm giving you a castle for that.",
    "We lead. Don't let go of it.",
    "Notice how the boss stopped gloating?",
    "Carry on exactly like that.",
  ],
  streak: [
    "You're making this look easy. It isn't.",
    "My generals should study this.",
    "Another good one! Don't stop.",
    "My sword is getting bored. Well done.",
    "What a run! My court is on its feet.",
  ],
  thin: [
    "Count them. It won't take long anymore.",
    "Their army could share one horse now.",
    "There's hardly anyone left to surrender.",
    "Keep at it. They're running low.",
    "They'll be down to the furniture soon.",
  ],
  nearly: [
    "Almost. Don't hand them a thing.",
    "I can hear them packing the throne.",
    "Steady now. End it cleanly.",
    "Someone wake the trumpeters. We're close.",
    "They have nowhere left to hide. Finish it.",
    "I'm already practicing my victory wave.",
  ],
};

/** For one power of one boss, by its moment (king-power-lines.ts has the God King's): at least one for every boss once there are any. */
export const GOD_QUEEN_POWER_LINES: PowerLines = {
  // Ginger
  freeze: ["I'd like that cookie broken in half."],
  // Boingo
  pie: ["Throwing dessert? Who raised this clown?"],
  // Grex
  spark: ["On fire? I just had that floor polished!"],
  // Hollow
  dark: ["I give orders in the light, thank you."],
  // Big Boy
  block: ["I will not be stopped by a toy."],
  // Sawyer
  split: ["Cut one pawn, get two? I want that saw."],
  // Wrangler
  drag: ["My soldiers are not cattle!"],
  // Alfil
  fuse: ["I'll need a bigger gate for that elephant."],
  // Chub & Chirp
  hop: ["Nobody jumps over my pawn without asking!"],
  // Smudgy
  camouflage: ["There's a spy in that row of pawns."],
  // Moo & Moon
  moonbeam: ["The moon is taking sides now?"],
  // Puddles
  plantMany: ["Whatever he's growing, I won't eat it."],
  cheer: ["A garden should not fight back."],
  // Babur
  place: ["That balloon had better be a gift."],
  // Folio
  fold: ["Unfold my soldier this instant!"],
  // Timber
  build: ["He made a soldier out of firewood."],
  // Dash
  slap: ["That cat owes us every second back."],
  // Don Dough
  doughRise: ["The bread has joined their army."],
  // Chandy
  lockOn: ["Lower that rifle. This is a royal court."],
  // Birdie
  trainSignal: ["Who laid tracks through my kingdom?"],
  // Bramble
  comb: ["No one of mine sets foot in that honey!"],
  // The Stranger
  frostfire: ["Our finest, frozen! He knew who to pick."],
  // The Abominable Snowman
  snowball: ["Snow belongs outside the palace!"],
  // Santa
  sleigh: ["That's not what I asked for, Santa."],
  // The Hidden Boss
  bullet: ["My speeches run longer than a minute."],
};
