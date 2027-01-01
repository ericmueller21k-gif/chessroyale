# The anti-cheat surge (Jan 1, 00:50Z to 02:57Z)

**Eric, 00:46Z:** "what I want to do is right now even get more helpers on this anti-cheat to do anything they can to just assist, whether that's pulling game data, doing tests, or building test setups, coming up with ideas,
and then wiring it all together in a combination for those that this would be for manual reports. If someone gets reported twice, maybe they go through a deeper [check] … I feel we're getting small gains here, and then the idea
is if we add it all up, we should get a lot more confidence."
**The clock:** at 02:40Z you get a message to push and hand off; at 02:57Z you're paused and resumed later. Push real work at every step, and keep a ten-line handoff at the top of your page.

Read first: `rules-common.md`, `../anticheat/README.md` (what's live, numbers, weak spots, dead ideas, lessons), then your job below and the pages it names. Don't redo a lane's work: message its session (list in the README).
Detection only, on our simulated players and public game records. Nothing live by itself; whatever judges people runs logged first. Honest people first: compare at an equal honest rate, on people the idea never saw.
Real usernames and Lichess marks never go on a branch (random numbers by message). Lichess's site: one request at a time, generic client name; the open database is better. You have 4 cores of your own for two hours: use them.
GitHub's batch runners only after asking the director. Your page is `notes/anticheat/<lane>.md`, its text by message if you can't push there. No PR: branch, sha and a body of 40 lines at most to the director.

## One shape for every reading, so they can be added up
```ts
/** What one way of looking says about one player. evidence: natural log of how much likelier these games are from an engine user than from an honest player of that level (3 = 20 to 1; below 0 speaks for them). */
interface Reading { name: string; evidence: number; games: number; moves: number; from: number; to: number; said: string /* one plain sentence for the reviewer */ }
type Reader = (games: PlayerGames) => Reading | null;   // null: not enough to say anything. Pure, no database, no clock.
```
Readings that look at the same moves aren't independent: adding them counts one thing twice. J2 measures how much.

## The jobs
**J1. The full file (the wiring). `claude/anticheat-full-file`, page `full-file.md`.** Eric's double report. When a player is reported by two different people (each within the limits `claude/fair-reviews` builds: read its page
`reviews.md` and its branch), or reaches watch, or an admin presses a button: collect all their stored games in every mode, run every Reader on them, add the deep check's reads within its budget, store one file per player, and show it on
the case page: each reading's sentence, games read, the sum, and what's missing. Logged only: it opens no case and changes nothing. Start with the Readers that exist in the live code (1 v 1 levels, second engine, slow step, the
crowd's match scores), leave one line per new Reader to add. Ties: a report can never make anything worse for somebody whose games read clean, and many reports on one player cost one file.
**J2. Adding up. `claude/anticheat-sum`, page `sum.md`.** One table: the same people, all readings in one row. Get the finished Readers from their lanes (ideas: `refit+move late`; duel: levels, guard; decoy: plain recaptures' seconds;
deep check), run them on the same honest people and the same simulated engine users, measure how far they overlap among honest people, and make the simplest sum that's right about it. Say what the sum finds at an equal honest rate
against the best single reading: 20, 30, 40% of moves, spikes, the actor, by 5, 10, 20, 50 games. This is the baseline the case readers A and B must beat; give them the table.
**J3. Hard finds. `claude/anticheat-hard-finds`, page `hard-finds.md`.** Eric, 00:43Z: somebody who cheats on a steady 20% "plays exceptionally well in 1 out of every 5 moves … that would just never make sense for a human … especially when those
moves are hard to find". Independently of the ideas helper (session_01JuCWRsQqeitAY9iJ8E9GAB, same question on its own people: agree who reads which people): from public games with evaluations, measure by rating and position how often people
find a move that few find. Then one person over 25, 50, 100 games: does an honest person's share of hard finds stay near their level's, and how fast does a 20% or 25% user leave that range?
**J4. The honest people we'd get wrong. `claude/anticheat-honest-edge`, page `honest-edge.md`.** Build the hardest honest bank from public games: fast improvers, players back after a year, strong players on a new account, heavy theory players,
one-opening players, tactics specialists, very slow and very fast players, mouse-slow and premove-heavy ones, players much better in one speed. 20 or more of each, 30 games where there are. Then run every finished reading on them:
which reading flags which kind, and what rule would stop it. Hand the bank's totals (never names) to J2.
**J5. Engine users of every kind. `claude/anticheat-many-engines`, page `many-engines.md`.** Our simulated engine users mostly use one engine. Make the test players broader: other open engines and versions, weak and deep settings, phone-speed
analysis, a user who takes the 2nd to 5th choice, one who follows only when worse, one who stops at a comfortable lead, one at 20 and 25%. Say which of today's readings fall when the engine changes. Ask the exam helper
(session_01JuCWRsb82UXtJx5iJxaQgE) before choosing kinds, so the exam's kept-back ones stay its own: it answers only "pick another" or "fine".
**J6. The bench. `claude/anticheat-bench`, page `bench.md`.** We have no real person who copied by hand. An admin-only page where a tester plays a normal game against a practice bot, once honestly and once while passing every move through
a second board by hand, with each move's time kept (and the line's delay); at the end one button gives the numbers. No rank, no coins, nothing on the player's record. Plus a one-page guide a tester follows in ten minutes. Use the same
game screen as the 1 v 1; helper D (session_01JuCWRsiHdbev4QCanXKR6n) will add its checks to it, so agree on that seam first. Helper C (session_01JuCWRrwwPNnJ21BazENsFt) says what to record.
**J7. Squads. `claude/anticheat-squads`, page `squads.md`.** Squads has no evidence of its own. Read `modes.md` (pick 3) and `crowd.md`: what does a Squads match store today, which Readers fit it as they are, and what's the smallest
change that lets it give a Reading? Measure with simulated people first. `claude/fair-reviews` lands before any code of yours: stay off its files.
**J8. The checker. `review/anticheat-numbers`, page `checked.md`.** Trust nobody's table. For each claim in the README and the lane pages: is the honest set really unseen; are the same people counted twice; do the planted moves give themselves
away; does "engine user" use our own judge's moves; is the honest rate's uncertainty stated; would it hold at our players' ratings? Re-run the two or three claims we'd build on (`refit+move late`, the guard at 4, recaptures' seconds) from
the lane's own code with other random choices. Message the lane first when something's wrong, then the director.
