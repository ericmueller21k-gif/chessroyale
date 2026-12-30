# Review: etchings in the game (part B)

Read `rules-common.md` first. Read-only: push nothing, open nothing, don't wait on CI. About 40 minutes.
Branch `claude/etchings-in-game` at 489ea233d against main. PR body `notes/pr-body-etchings-in-game.md`; stills `stills/etchings-in-game`; the job's brief is in `notes/briefs/` (etchings). `TRACKERS.enabled` is false and stays so: only admins see any of it, and **with the switch off nothing may change for a player**. Prove that first.

Look hardest at:
1. **The end page's fix in `account.ts`** (it's live code for everyone): the counts kept from before the game; a second game without a reload; two tabs; signing out and in as someone else; a game that ends while the profile is still being read.
2. **The new optional field `forged`** from the server: an older app with a newer server and the reverse; what the opponent learns that they shouldn't; its size; the test ladder. The counts it carries can't be made up by a client.
3. **During a game:** a pop or the card never changes a clock, a move, a premove or a drag; the card closing on a tap that also counts on the board can't play a move the player didn't mean (a tap on a piece hidden behind the card, a double tap, a drag that starts on the card, promotion). The card on the opponent's turn end. The rank fading out at 360 px always comes back, also when the game ends, or the screen turns, in those 3 seconds.
4. **Pops:** once a game after a reload or a dropped connection in the middle (not twice), at most 3 waiting, round numbers.
5. Names shown: a renamed or unknown etching from a newer server doesn't break the strip.
Report to me by message: blockers, small ones, what you ran and what you only read. Anything about fair play or getting counts wrongly goes only in that message, never in a file.
