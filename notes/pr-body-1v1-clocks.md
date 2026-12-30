# 1 v 1: the clocks, and coming back into a game

Four fixes from the 1 v 1 look (`notes/briefs/1v1-clock-fixes.md`), one commit each, then two for the review's findings. Decision: `docs/decisions/2026-12-30-duel-clocks-and-coming-back.md`.

**What a player sees**
- A resignation and an agreed draw show the clocks as they were at that moment: the last turn's thinking comes off the side to move.
- Coming back into a game, the board and clocks come at once, before the chat's three reads. The chat box is in its place, greyed, until they're in.
- A slow first message no longer leaves the vote, the countdown and the clocks late: the next quicker message puts them right. A message that waited out a phone's sleep never gives your turn its time back, and the page shown again asks for the game afresh.
- Searching behind a Wi-Fi sign-in page, or on any answer that isn't ours, says "Reconnecting…" and asks every 2 s. It asked again at once, in a tight loop.
- A bot game on a sleeping phone: the bot no longer loses on time or gets the game called off, and its engine gets its time again. Your own clock runs on through a sleep on your turn.
- Accept pressed after the offer lapsed does nothing. It used to make a new offer of yours.

**Chat bans (stored moderation; the reason for the full lane)**
- The account is still read before everything. A player's ban and switch are read as they join, and no line of theirs, typed or quick, goes out before that. If it fails, lines are refused with "Servers are busy. Try again in a moment." (shown for a quick line too) and the next line reads again.
- Reads per join with chat on: 3 (4 before), up to 6 when the database is slower than the player's round trip.

**The protocol:** `draw` may carry `accept: true`. No version bump: an older app or server works as before.

**Checks changed:** none, and no guard test touched. New tests only, each failing on the old code: `duel-rules` (5, of which 2 failed before; 3 pin endings that were right), `duel-do` (7; its harness can hold or fail the database), `duel-room` (1), app `duel` (5), `typed-match-chat` (1), `bot-draw-offer` (8, of which the one on your own clock passed before too).

**Run here:** every package's typecheck (app, server and chess again after the review); the 1 v 1, chat and residents unit tests; six `ranked-1v1` specs on the phone project (two players to mate, typed chat, the start, resign and flag, reload and draw, a dropped socket). No CI yet: it starts with this PR, and runs every spec (`settings.ts` changes `RANKED_1V1`).

**Not checked:** the vote's flash frame by frame when a time is corrected in the middle of it; a real phone's sleep (the tests move the clock). No key-sizes sheet: nothing moves or resizes, and the greyed chat box is the one already shown while chat can't be typed in.

**Merging with the other 1 v 1 branches:** `claude/1v1-feel` conflicts in `duel.ts` `askDraw` (keep `sendDraw(…)` here and `link.ask()` there); `claude/focus-mode` in `DuelVote.tsx` (the `closedAt` ref goes with `winDelay` to where that branch moved it).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu5CFkUsyQBCbBMy7r
