# 1 v 1: clocks and coming back

Read `rules-common.md`, CLAUDE.md, `docs/areas/ranked.md`, and the report these come from: `notes/explore-1v1-code.md` (numbers below are its numbers, with file and line and throwaway tests to start from). Branch `claude/1v1-clocks`, from main.
Eric (Dec 30): "I want this mode to feel fucking flawless."

**Build**, one commit each, each with a test that fails before and passes after:
1. (1) A resignation and an agreed draw take the last turn's thinking time off the side to move, in online, bot and town games. Look for any other ending that keeps the old clock (no first move, a player leaving, checkmate by the last move with its increment) and say what each shows.
2. (2) Coming back, the game is sent first; the three chat reads follow and the chat is sent when they're in. Typed chat stays closed until the ban and the switch are read, also when a read fails. Nobody's ban is ever skipped, and no line shows that shouldn't. The account read stays before everything.
3. (4) The app keeps the server's times and converts once, in `snapshot()`. Check every reader of a time (the vote, the countdown, the strips, the red clock, the finisher, the recorder, two tabs). Look whether 50 v 50 and Squads have the same fault and report it; change them only if it's as small.
4. Small ones: the search's answer that isn't JSON waits 2 s before it asks again; the bot's clock doesn't run while the page sleeps (nor may a sleep help the player's own clock); an Accept that comes after the offer lapsed does nothing; delete `BotDuel.next()` if nothing uses it.

**Not here:** 3 (silent opponent: waits for a measurement), 5 (it goes with the feel fixes), 6 (guard tests), 8.
**Others in the same files:** `claude/1v1-feel` (premoves, sounds, `link.ts`, resending a move) and `claude/focus-mode` (moves parts out of `Duel.tsx`). Keep out of `Duel.tsx` where you can. No guard test's check changes.
Lane: full, for the chat ban (stored moderation) and the results. A reviewer reads it after you.
**Deliver:** area page, one decision note, PR body `notes/pr-body-1v1-clocks.md`, a message with the sha.
