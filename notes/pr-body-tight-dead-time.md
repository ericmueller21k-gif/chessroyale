**A clock at 0:00 does what it promised** (job 20, `dead-time`)

Every wait in the game was measured on a phone screen at real pace, or read in the code. Three held the screen for nothing, and are fixed.

- **A boss battle's clock run out ends the battle at once.** With no move in, solo, a party and Santa's match first waited for scores that couldn't change the loss: up to 15 s for a party, up to 20 s a try in Santa's match, which could then end with no result. The Snowman's match got this fix on Dec 22; now every boss battle on a clock has it (Dash's never ends on time).
- **A move that comes as the clock runs out is no longer shown**, since the battle is already lost on time and it is never played.
- **The Weekly Cup's countdown turns into round 1 within a few seconds.** It could stand at 0:00 for 20 s or more: the server kept its list for 20 s, and a viewer's app asked every 16 s.

**Waits over 1.5 s, and what's on screen**
| Wait | Seconds | On screen |
|---|---|---|
| Boss battle: loading, then his intro | 2.7 to 5.8, then 5 to 8 | "Loading the boss…", then his entrance |
| Boss: a power, start to end | 2 to 8.4 | its banner and its scene |
| Boss: a mate to the result | 4.0 | his attack on your king |
| Boss: the clock at 0:00 to the result | now under 0.5 (was up to 15 or 20) | the result |
| 50 v 50: your pick to the reveal, the reveal, the other team's turn | 0.6 to 3, 4, 5 | "Waiting for other players", the move, their turn |
| 50 v 50 and Squads: each vote's end to the next screen | 4.2 | the result, "… in 4…" |
| Squads: the draw to the first move; between rounds | 7.8; 20 (setting) | "Board 1 · starting soon"; a countdown |
| 1 v 1: versus, the vote's result and countdown | 2.4, 6.6 | the two players, the countdown |
| 1 v 1: a resignation, or the first move's time out | under 0.2 | the result |
| Auto Chess: buying; an online round's result | 30, 12 (settings) | the shop with its clock; the result |
| A crate | 6.4 | the spin |
| Chess Town: loading; the Battle Tower's door | 4.2; 1.7 | the loading list; the door |

Loading times are from a test machine without a graphics card. Every other pause is a setting, so it stays.
**Tests:** 6 added (solo 1, party 2, Santa's match 1, the Cup's list 1, its asking 1); each failed without its fix. No existing check changed or removed. The boss clock was also run out in a browser.
**Lane:** full, with a second reader: it changes how a match ends, and Santa's match pays a prize. `runner.ts` is shared, so every browser spec runs. No new player words.
**Decision:** `docs/decisions/2026-12-24-dead-time.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtDihMkx9ui9nqkL3W
