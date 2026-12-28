/**
 * What the Storm Wizard says (storm-wizard.ts), for each of the God King's cues (godKing.ts KING_LINES): as many lines for each, in the
 * same order, each about as long as his, since the bubbles and the banners are sized for his. He is an old American battle mage: dry and
 * a bit grumpy, fond of his hat, and never surprised by the weather. A line that teaches says what to do first; the joke comes second.
 */
import type { ChampionLines, PowerLines } from "./champion-voices.ts";

export const STORM_WIZARD_LINES: ChampionLines = {
  intro: [
    "I brought my own weather. Tap me for some.",
    "I have owned hats older than this boss.",
    "The staff is charged. So am I.",
    "I'll be over here. Call me if it goes badly.",
    "I was napping when this boss woke me. It'll regret that.",
    "Chin up. I've seen a lot worse than this.",
    "I read the clouds this morning. They're on our side.",
    "Send out the pawns. Storms start small.",
    "I've got three hundred years of practice at this.",
    "Don't mind the thunder. It's just clearing its throat.",
    "Hold the center. I'll handle the sky.",
    "This staff has outlived nine bosses so far.",
    "Cheer up. I'm on your side.",
    "I came out of my tower for this. Make it worth the walk.",
    "Take your time. I'm very old and very patient.",
    "I smell rain. That's my doing.",
    "Guard your queen. I can't conjure you another.",
    "The board is set, and the sky is getting dark.",
    "Open well and I'll do the rest.",
    "My knees said stay home. I ignored them.",
    "Impress me. It's been a while.",
    "This boss is loud. I'll be louder.",
    "Play calmly. Leave the yelling to the sky.",
    "Everyone ready? Good. Keep your hair off the staff.",
  ],
  idle: ["No hurry. I'm very old.", "My beard is full of static.", "Think it through.", "I once waited a century for a move.", "I read a long book on this position once…"],
  nudge: ["Tap me for some weather.", "I'm right here, crackling away.", "Say when, and the sky falls."],
  queenDanger: ["Your queen is in trouble!", "Save the queen!", "Watch your queen. A storm is near her!", "They want your queen. Move her or put a guard on her!"],
  inCheck: ["Your king is in check. Fix that.", "Check! Cover the king.", "Heads up, your king is in check!"],
  greatMove: ["Magic! And I should know.", "I felt that one in my beard!", "Wow. Even my hat is moved."],
  goodMove: ["Nicely done!", "A solid move.", "Yep, that'll do.", "Good. Keep it raining."],
  badMove: ["Hm. I've seen worse.", "Well… it happens to us all.", "Ouch. Let's move along.", "I'll pretend I was asleep for that."],
  crowdCapture: ["One for my shelf!", "Nobody's going to miss that.", "Swept off by the wind!"],
  crowdCheck: ["Check! Let it sweat.", "Their king is running. After it!", "Keep at it. It has nowhere dry to hide!"],
  bossCapture: ["Hmph. We go on.", "It has teeth. Be careful.", "It'll pay for that!"],
  bossBlunder: ["The boss blundered! Go on!", "How nice of it. Take that right now!", "It slipped. Rain does that.", "It's wobbling! Want me to finish it?", "A blunder! There's a good answer here."],
  staggered: ["Its ears are still ringing!", "Look at it wobble.", "It's dizzy. Hit it before it clears!"],
  struck: ["That left a mark.", "Lightning, as promised!", "I love that noise!", "It'll smell like smoke for a week."],
  kingPlays: ["Let an old man try.", "I know this one. Watch.", "Stand back. My turn now.", "I'll take this move."],
  winning: ["The wind is with us.", "Almost there. No naps until it's over.", "We're ahead. I may get my nap yet.", "Every square we take is a little sunnier."],
  losing: ["It looks grim. I kind of like grim.", "We're behind. A bolt may fix that.", "That stung. Hold on to your hats.", "It's a bad patch. Storms pass, you know."],
  spent: ["I'm out of lightning. It's up to you now.", "No charges left. I'll cheer.", "Not a spark left in me. Keep going.", "The clouds are empty. It's your turn."],
  lastStand: ["Get behind the hat. I got this.", "Not under my sky!", "Go on. I'll hold off the storm!", "Go! I'll bring the storm."],
  lastWords: ["Find… my… hat… for me.", "Tell them it was a fine storm.", "Go on. I'll just rest my eyes."],
  rise: ["I was only resting my eyes.", "Up again. Where's my hat?", "One more time. My knees object."],
  blizzard: [
    "Our queen walked out of that one completely dry!",
    "All frozen but our queen. She can still move.",
    "Ice all over, but our queen can still move!",
    "Amateur snow. It missed our queen.",
  ],
  blizzardKing: ["All frozen! Only our king can move, for now.", "A weak storm. It couldn't even freeze our king.", "The king can still walk. Gently, now.", "Only the king can move. Easy now."],
  blizzardOne: ["Only one piece can move now. Use it wisely!", "All but one are frozen, for now. Pick well.", "Just one of ours can still move!", "Only one can move. The cracked ice goes next."],
  thaw: ["The ice is cracking! More of ours can move.", "The ice is going! Back to work.", "Some are free now. The rest come next.", "Drip, drip. A few more of ours are loose.", "There goes the ice. Get moving."],
  thawed: ["The ice is gone. On your feet, all of you!", "All melted! Every piece can move again.", "That storm is over. Mine isn't!"],
  funhouse: ["Upside down? My hat stayed on!", "That clown moved our piece! We'll fix it.", "He moved for us? Fine. We'll work with it.", "Cheap tricks! I know good ones."],
  showdown: ["We have to take a duel. Pick the right one!", "At least one duel is a trap. Look twice!", "Our next move is a duel. Pick the best one!"],
  fullMoon: ["The moon has made him stronger! Every move counts now.", "I feel his power, and it's close to mine. Be careful!", "The moon filled him up. He plays his very best now!", "I could cover the moon. It would only make him mad."],
  mateThreat: ["Mate is close! Cover the king.", "It threatens mate. Look again!", "It's at the door. Guard the king!"],
  queenLost: ["Our queen is gone. Play on!", "The queen! They'll pay for it.", "They took the queen. Hold steady."],
  queenWon: ["Down goes their queen!", "Their queen is ours! Love it!", "Their queen is gone. Keep going!"],
  foeIntro: ["The sky went quiet. I don't like this one.", "Careful. My staff hums low and dull near this one.", "I've never met one like this. Trust your own moves."],
  foeBlocked: ["My bolt... it went around him!", "Nothing! It didn't even singe him.", "I can't reach him. You'll have to do this without me."],
  fireTile: [
    "That tile is on fire. Don't stay there too long!",
    "That square is burning! Move off it soon.",
    "Hot ground! Step off it before it flares up.",
    "Fire under that piece. Move it soon!",
  ],
  dough: ["Flatten it before it rises!", "Squash it before it grows!", "Press it flat before it rises."],
  shotQueen: ["He's aiming down our queen's file. Put a piece in front!", "His rifle is on our queen. Get her behind a pawn!", "He's locked on! Block the line to our queen!"],
  shotRook: ["He's aiming down our rook's file. Put a piece in front!", "His rifle is on our rook. Get it behind a pawn!", "He's locked on! Block the line to our rook!"],
  rushAsk: ["Put the pieces back where they came from. Hurry!", "Every piece to its own square. Move it!", "You saw the board. Put it back, fast!"],
  rushWell: ["What a memory!", "Every piece is home. Nice work!", "Sharp eyes! I lose my hat daily."],
  ballNo: ["The Crystal Ball can't be used now.", "The Crystal Ball won't work now.", "No ball today. Trust your eyes."],
  // Answers to a boss's powers, then cheering you on (godKing.ts ReactCue; champion-reacts.ts). Each is true of every power of its kind.
  tricked: [
    "Hey! I was watching that.",
    "I blink for one second, and look at this.",
    "In my day, we took turns.",
    "Put that back where you found it!",
    "Keep that up and you'll be a toad.",
    "Somebody check its sleeves.",
  ],
  hurt: [
    "I had plans for that.",
    "That one was about to retire.",
    "I'm adding that to its bill.",
    "Ow. Now I'm awake.",
    "I only just learned that one's name.",
    "The sky saw that.",
  ],
  rushed: [
    "I'm three hundred. What's the hurry?",
    "My hourglass never gave me this trouble.",
    "I liked sundials better.",
    "Nobody ever rushed a good storm.",
    "Ignore the ticking. I ignore my knees.",
    "Somebody unplug that clock.",
  ],
  stuck: [
    "My back does that every morning.",
    "Sit tight, kid. This blows over.",
    "Fine. The others can do the walking.",
    "Nobody panic. I've napped through worse.",
    "It'll wear off. Everything does.",
    "Don't tug. You'll only pull something.",
  ],
  closed: [
    "Watch your step. And your hem.",
    "I've seen roomier broom closets.",
    "Well, there goes the scenic route.",
    "Fine. I hated that square anyway.",
    "Who's going to clean this up?",
    "Take the long way. You're young.",
  ],
  aimed: [
    "My left knee says trouble's coming.",
    "I know a gathering storm when I see one.",
    "I'd bring an umbrella for whatever that is.",
    "I don't like it, but I don't like much.",
    "Eyes open. Hats on.",
    "Well, that's not decoration.",
  ],
  stronger: [
    "Great. It's been eating its greens.",
    "Taller trees make better lightning rods.",
    "I was strong once. It ruined my back.",
    "Big deal. I did that at your age.",
    "Somebody's been reading my spell books.",
    "Now I need a bigger bolt.",
  ],
  shrugged: [
    "I've sneezed worse.",
    "And I held on to my hat for that?",
    "Light drizzle. We'll dry off.",
    "I stayed up past eight for this.",
    "Call me when it starts.",
    "That spell needs work.",
  ],
  ahead: [
    "Clear skies ahead. Keep going!",
    "Look at that. I nearly smiled.",
    "My beard is standing up. Good sign.",
    "You're ahead. Act natural.",
    "That's one less of them to rain on.",
    "Keep it up and I'll lend you my hat.",
  ],
  streak: [
    "Good move after good move. Who are you?",
    "You're crackling! I know the feeling.",
    "Careful, you'll put me to shame.",
    "I'd take notes if I had my glasses.",
    "Don't stop now. I'm wide awake.",
  ],
  thin: [
    "It's getting awfully quiet over there.",
    "A stiff breeze would finish them.",
    "The clouds are parting, and so is that army.",
    "Plenty of room over there now.",
    "Fewer and fewer. I can stop squinting.",
  ],
  nearly: [
    "Nearly there. I'll warm up the soup.",
    "One more good gust and it's over.",
    "Steady now. Bring it on home.",
    "Finish it, kid. My bed is calling.",
    "I'm fixing my hat for the victory picture.",
    "This boss will grumble about us for years.",
  ],
};

/** For one power of one boss, by its moment (king-power-lines.ts has the God King's): at least one for every boss once there are any. */
export const STORM_WIZARD_POWER_LINES: PowerLines = {
  // Ginger
  freeze: ["A cookie that does ice? Baking has changed."],
  // Boingo
  pie: ["There's pie in my beard. It's lemon."],
  // Grex
  candle: ["Fireworks? This hat is very flammable!"],
  // Hollow
  dark: ["Who blew out the candles? I was reading."],
  // Big Boy
  bounce: ["My hip can't take that kind of bouncing."],
  // Sawyer
  boardsaw: ["Great, now we own two small boards."],
  // Wrangler
  drag: ["Rope my hat and we'll have words, cowboy."],
  // Alfil
  slam: ["Pawns in the clouds. That's a new forecast."],
  // Chub & Chirp
  hop: ["A rabbit on a bug. I need to lie down."],
  // Smudgy
  repaint: ["It took our piece with a paintbrush?"],
  // Moo & Moon
  moonbeam: ["The sky is my job, cow!"],
  // Puddles
  cheer: ["It grew soldiers from seeds. I grow basil."],
  // Babur
  place: ["A balloon near my lightning? Bold."],
  // Folio
  crease: ["It folded the board. I can't fold a map."],
  // Timber
  gnaw: ["It ate our pawn. Keep it away from my staff!"],
  // Dash
  slap: ["That cat stole our time. I have little left!"],
  // Don Dough
  doughRise: ["Bread shouldn't stand up on its own."],
  // Chandy
  upgrade: ["More parts on that rifle? My staff has one."],
  // Birdie
  trainSmash: ["A train indoors, run by a bird. I'm too old."],
  // Bramble
  comb: ["Honey, laid like a net. Walk around it!"],
  // The Stranger
  frostfire: ["That ice has fire in it. Nice work, sadly."],
  // Santa
  sleigh: ["No gift for me, again. Three hundred years!"],
  // The Abominable Snowman
  snowball: ["Snowballs? Fine. I throw hail."],
  // The Hidden Boss
  bullet: ["No time for a nap now, kid. Play fast."],
};
