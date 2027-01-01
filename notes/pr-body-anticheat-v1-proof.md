# The anti-cheat, version 1: proved end to end on the real server

**What changed.** A test plays made-up accounts through ranked 1 v 1 on the real local server (sign-up, queue, whole games, both devices' scores, our program's deep checks and prices) and watches the anti-cheat work by itself. Only clocks are ever set by hand.
- `e2e/anticheat-v1.spec.ts`: one test for CI, about 5 minutes: two best-move players and two honest ones. Four longer ones run with `ANTICHEAT_LONG=1`: the way out, mixed choices, our residents in the pool, a whole Weekly Cup.
- `docs/areas/anticheat-v1.md`: what happens to a cheater in ranked, on one page.

**What it showed**
| Step | Result |
|---|---|
| Noticed | after game 1 |
| Moved to the pool | after game 2, before their third |
| Paired only with others there, off everyone else's ladder | yes |
| Same coins and XP; nothing in any answer or message differs from an honest player's | yes |
| A moved player's Cup prize waits, honest winners are paid | yes, after the fix below |
| The lock | after 11 pool games, in the Cup runs |
| Two players moved by mistake get out, meeting others in the pool | after 7 and 10 pool games |
| One meeting only our residents gets out | after 7 pool games, about 45 minutes |
| Honest players moved, watched or reviewed | none |

**Fixed on the way**
- **One locked Weekly Cup winner held up everyone's prizes for 72 hours.** Nobody scores a locked player's games, and the prize check waited for them. Now that prize goes to a person at once and the others can be paid. The same holds if they were freed or banned since. Reviewed by the two-game rule's reviewer: SHIP.
- **"Needs you" listed someone in the pool for 20 games as "0 days", dated up to 14 days ahead,** so they sorted last. It now says "20 games", from the day that was reached.

**Known limits, not changed here**
- The way out is slow: in simulated pool games 22 of 97 honest players were out within 10, 35 of 86 within 20, when a person looks. Short, one-sided games count few moves.
- The Weekly Cup still pairs pooled players with everyone.
- The cheaters here use the judge's own engine, the easiest case to catch.

**Player-visible changes:** none on screen. Cup winners are paid without waiting for a locked player's games.

**Checks changed or removed:** none in main. The new CI test lets an honest player be *noticed* (it costs up to 30 s of search, and happened in 2 of the last 5 runs, whose honest games are cut short) and fails if one is moved, watched or reviewed. It leaves out the day's quests, which are drawn by account id.
**Tests:** at 2b778c265, with #2023 merged in: all 11,072 server, core, app and anti-cheat unit tests, the typecheck and the CI proof test pass. Since then: main's #2024 (docs, scripts and one test), a page edit, and how long a game in the residents test may last. No live code. The longer tests passed on earlier commits of this branch: the way out, mixed choices and the whole Cup. The residents one hasn't passed yet: the server let the player out after 7 pool games, then the test gave up on a rapid game at 8 minutes. It may now take 25; that test is being run again.
**Lane:** full (money and fair play).
