# Part 4: Squads, the script (draft 2, Dec 23: as built)

Branch `claude/tutorial-squads`. Read against `docs/areas/squads.md`, the rules (`packages/chess/src/squads`) and the Handbook.
Words in `{braces}` come from settings or from the demo; today's value is beside each one below.

**The demo.** The real screens (`SquadsQueue`, the vote, the match) on a stand-in for the lobby's server, on the device. It runs the
real Squads rules with fixed picks, so the boards, the turn order, the coin and the clocks are what a real lobby would show. All games
are played out from the first move and end in a real checkmate. You're seat 1 of the Rooks. Teammates (bots): {mate1}, {mate2}, {mate3}.

## The steps

| Step | On screen | Lit | What he says | What you do |
| --- | --- | --- | --- | --- |
| `beam` | the short beam on your pawn | your pawn | "This one is Squads, where you play on a team of {4}." | tap |
| `squad` | the waiting room, 8 squads formed | your squad's box | "This is your squad, the {Rooks}. You can bring up to {3} friends, and bots fill any empty seats." | tap |
| `lobby` | same | all eight squads | "{8} squads play a knockout. If your squad wins its match, it goes on to the next round." | tap |
| `vote-mode` | the real vote, 1 of 3 | the Classic zone (first) | "Everyone votes before the game. The other two modes are still being made, so put your pawn on Classic." | tap the zone; the others walk to it |
| `vote-start` | vote 2 of 3 | Normal (first) | "Next is how the boards start. Normal is the usual chess setup." | tap the zone |
| `vote-clock` | vote 3 of 3 | {Blitz 3+2} (middle) | "Last is the speed. Let's go with Blitz." | tap the zone |
| `voted` | the vote's result | the winning card | "Looks like this one will be Classic, with the normal setup and a Blitz clock." | tap |
| `relay` | round 1's opening card | the card | "Round 1 is called Relay. You play the {Knights} on {3} boards, and your squad needs to win {2} of them." | tap |
| `first-move` | Board 3, you're White | the pawn's move, e4 | "This is your board, and it's your move. Play the lit one." | play e4 |
| `boards` | the moves land on all boards | the tiny boards | "Your teammates play the other two boards at the same time. Once you've moved, you can tap a board to watch it." | tap |
| `order` | same | the turn order | "Your next move is on a different board. This list shows who plays on this board, and when." | tap |
| `next-board` | Board 1, a teammate's e4 already on it | the knight's move, Nf3 | "{mate1} started this game, and now you carry it on." | play Nf3 |
| `clock` | same | your squad's clock | "Your squad shares one clock for the whole tournament. The first {2} seconds of a move are free, and then it runs." | tap |
| `clock-quick` | same | your squad's clock | "Every move made in time adds {2} seconds back, so quick moves give your teammates more time to think." | tap |
| `standings` | same | the standings (a strip on a phone, the side column on a computer) | "Here you can see every squad, who is still in and how much time they have left." | tap |
| `relay-mate` *(skip ahead)* | Board 3, turn 9, the match 1–1 | the knight's move, Nd5 mate | "Let's skip ahead a little. It's 1–1, and you can win the last board right now." | play Nd5# |
| `relay-won` | the match won 2–1 | the board and the tiny boards (the skip button covers the score on a phone) | "Checkmate! That's {2} boards out of {3}, so your squad goes through." | tap |
| `bracket` | the bracket, round 1 done | round 2's card with your squad | "The {Knights} are out. They can stay and watch, or go and play another game. You meet the {Bishops} next." | tap |
| `pairs` | round 2's opening card | the card | "Round 2 is Pairs, on {2} boards. Now you share every move with a partner." | tap |
| `pick` | Board 1, your partner's e4 already showing in blue | your move, d4, then Lock in | "You both pick a move, and a coin decides which one is played. Choose the lit move." | play d4 |
| `pick-lock` | same | Lock in | "Now lock it in." | tap Lock in |
| `coin` | the coin's reveal, e4 lands | the board | "The coin went with {mate1} this time." | tap |
| `same` | Board 2, a new partner has picked Qxd5 | the same move, then Lock in | "You can also pick the same move as your partner. Then it's played for sure, and there's no coin." | play Qxd5 |
| `same-lock` | same | Lock in | "Lock it in again." | tap Lock in |
| `token` | "Same move: Qxd5 plays · a token used" | your squad's tokens | "That uses one of your squad's {5} tokens. If it was the only good move, you get the token back." | tap |
| `final` *(skip ahead)* | "SQUAD FINAL" card, both squads | the card | "Let's skip ahead again to the final. It's one board, and your whole squad votes on every move." | tap |
| `final-vote` | your teammates' picks on the board with their names | Qxh7 mate, then Lock in | "Your teammates have picked. Choose the lit move with them." | play Qxh7# |
| `final-lock` | same | Lock in | "Now lock in your vote." | tap Lock in |
| `final-won` | "Qxh7# plays · 3 of 4 votes", then the bracket with the Rooks as champions | the board, then the bracket | "The most-picked move is played, and a coin settles a tie. Checkmate, your squad won the whole thing!" | tap |
| `rank` | same | your squad in the standings | "Squads has its own rank, and your squad's place is what moves it. You also get XP and coins." | tap |
| `autochess` | same, nothing lit | none | "You may have seen Auto chess on the home screen. It's an experiment and isn't fully built yet." | tap |
| the kit's end card | | | | Next or Finish later |

**Length:** 31 steps with Lock in on its own, about 470 words. That's about 2 minutes 20 seconds of reading at 200 words a minute, and about 3 minutes 50 seconds in
all, counting a second a tap and an estimated 3 to 5 seconds for each move, vote and reveal. To get nearer 3 minutes, the first cuts
would be `lobby`, `clock-quick` and `rank`.

## Where I left the brief, and why

- **No Mercenary, and no shop.** Players can't choose Mercenary: since Dec 2 its card says "Coming soon" to everyone outside a test
  lobby, and the server refuses a vote for it (`PLAYER_MODE_OPTIONS`). Teaching its shop would show players something they can't find,
  against "say only what's true". When Mercenary opens, it's two more steps between `bracket` and `pairs`.
- **You don't get knocked out.** The brief says "being knocked out". Here the other squad is, and he says what happens to them, so the
  same run can reach the final.
- **No results page.** It shows XP and rank earned, and the tutorial gives neither. The bracket with your squad as champions ends it.
- **Left out to keep it short:** what happens when your squad's clock reaches zero, Armageddon, move replay, the time added each round, the
  {15}-second cap on a move, the move played for you when you miss one, and leaving early. The Handbook covers the last two. "No vote
  puts you with the crowd" is part 1's line, so it isn't said again here.

## What I need from the kit

1. **Words with values:** `say` as a key with values (`{ k, vars }`) beside a plain key, so numbers come from settings.
2. **A move on the board as `only`:** two squares glow (from, then to), a drag works too, and any other square gives the pulse.
3. **Two taps in one step** (a move, then Lock in), or I split those steps in two. Splitting works for me.
4. **The held clock** has to reach the Squads screens, which read `Date.now()` for the clocks, the timer bar, the reveals and the banners.
   One shared "game time" function the kit can hold is the smallest change. If the kit has another way, I'll use that.

## Questions for the director

- Is leaving Mercenary out right? I'm building it that way unless you say otherwise.
