# 1 v 1's start: the vote's result, a 5-second countdown, and your lines from your pawn (Dec 13, 2026)

Eric, Dec 13, after a ranked 1 v 1 (trimmed): "he voted the left, I voted the right. So then it obviously defaults to the middle… it
should flash the middle one green and then it should say which one while still on that voting screen. And then before the game starts,
I think there should be a 5-second countdown timer in the middle… nothing super fancy, maybe just black text… small to big or big to
small… like Dash's timer, but a little smaller in the middle… and then you have underneath you… boxes of your short text that you can
send, like good luck, have fun… those are things that you get to choose from your locker… I have lines 10 out of 10… change it… 7's
fine… it should show like 7 things kind of on the lower side of the board, like above where your pawns would sit… you click one of those
and then it says it, not in the actual chat box, but… your pawn sort of says it, like when you're in the town… if they say something, it
comes out of their pawn as a text box as well." On ties he asked for a 3-second roulette "in those cases where it has to randomly pick".

The brief: `notes/briefs/duel-start.md` on `claude/director-notes`. The director's calls, then the ones made building it.

## The director's calls

- **No roulette.** The vote's rule never picks at random (`votedControl`: the same pick, neighbors meet between, Bullet against Rapid is
  Blitz 3+2, one pick counts alone, none is Blitz 3+2), so the random case Eric described doesn't exist. The rule stays.
- **The result on the vote's own board** (`RANKED_1V1.overlayMs`, 1.5 s, in place of "Timer: Blitz 3+2" over the board): the zone the
  control belongs to (its name's speed: Bullet 2+1 is Bullet's, Blitz 5+3 is Blitz's) flashes green with the 50 v 50 vote's pick
  (`.vote-zone.win`'s three blinks, the "select" sound), and the line says the control. Both pawns stay on the board.
- **The countdown** (`RANKED_1V1.countdownMs`, 5 s, a new setting): 5, 4, 3, 2, 1 in the board's middle, Dash's count (`.cc-num`'s pop,
  big to small) at about two thirds of its size, black in the light theme and white in the dark one, each with the other ink round it. The
  server's start (White's first-move window) moves back by it: `duelStartsAt` = the vote's close + `overlayMs` + `countdownMs`, one rule
  for every 1 v 1 (ranked, the bot game, the town's bot games, the residents', the test ladder's, the Weekly Cup's). Abort in it is a
  dodge, as during the vote. No protocol change: the view already carries the close and the start.
- **Lines 10 → 7** (`QUICK_CHAT.maxLines`), the defaults trimmed to 7 (the crowd's three plans, "Trust the crowd", "Defend the king!",
  "Go for mate!", left the defaults; anyone can still pick them). A stored list longer than 7 reads as its first 7
  (`cleanChatPickList`), so no migration. The profile says "n/7".
- **Your lines as buttons** during the result and the countdown, through the game chat's relay with its rules; your pawn says the line
  in the town's bubble, the other player's pawn says theirs. They go when play starts.

## Calls made building it

- **Where the pawns stand.** Through the result each pawn stays where it voted, so you see both picks while the winner flashes; a pawn
  with no pick goes straight to where it talks. As the countdown starts the zones fade and each pawn glides (0.6 s) to the middle of the
  left end of its own third rank (White's a3, Black's h6: `duelTalkSpot`), so the countdown in the middle is clear and every bubble has
  room. Your buttons take the rest of your third rank, one a square (b3 to h3 from your side): seven squares for seven lines, above your
  chess pawns, never over the zones (ranks 4 and 5) or the countdown.
- **The bubble.** The town's look (white, rounded, a tail at the speaker; `.town-hint`, the street's painted bubble), growing with the
  board as the buttons do, over the pawn's head, growing away from the board's nearer edge. It stays as long as the one rule for a line
  says (`readMs`, by its length) or until that pawn's next line.
- **The line is in the chat's feed too.** It is the game's own chat line (the relay, mutes, a ban, chat off, the limits, reports), and a
  bubble is extra, never the only copy (.claude/LESSONS.md, "A move that went silent… a prompt gone too soon"). Eric's "not in the actual
  chat box" reads as where it shows on the board, not as keeping it out of the feed. A typed line said in the start comes from the pawn
  too ("if they say something, it comes out of their pawn").
- **Who can send**, as for the chat's own quick lines (behind its field): signed in, chat's opt-in on, not too young, and chat not off on
  the device. Otherwise the buttons show grayed (nothing hidden); with the opt-in off a tap asks to turn chat on ("Turn on chat?", once),
  as the field does. Chat off on the device: no bubbles either, as the feed shows none.
- **The bot game** has no chat, so its lines stay on the device with the same limits and lock; its bot greets ("Good luck!" or "Have
  fun!") once, `RANKED_1V1.bot.greetMs` after the close, with `QUICK_CHAT.botStartChance` odds. A resident's greeting moved from play's
  start into the countdown (scripts/residents/duel-client.ts), so it comes from its pawn too.
- **The Weekly Cup** (no vote): no zones and no flash; the pawns stand where they talk from the start, with the buttons and the countdown.
- **A spectator** (the town's watch) reads "Blitz 3+2 starts in 4" in the line under the board.
- **Chat never over the board** (Eric, Nov 4, docs/rules/eric.md): the pawns' bubbles in the start are Eric's own ask of Dec 13 and the
  one place a line shows over the board; recorded there as his named exception. Its guard (chat.spec.ts, the 50 v 50) is unchanged.
- **Classes** start `dv-sx-` (the start): a first try named the result's state `dv-result`, the result card's class, which drew the card's
  box over the board (.claude/LESSONS.md, "An empty box under the board": a plain word can already be another component's rule).
