# Load test, December 24: 1,000 players on staging, and the practice restore

Dec 24, 2026, 00:04 to 00:10 UTC, on main `05dd5b8d3`: one run of the same shape as Dec 17's ([report](staging-1000-dec.md)), 1,000 guests arriving over 60 s, each staying up to 300 s, 50 v 50. Then a practice restore. Staging was deleted after. The generator's own output: [`staging-1000-20261224-0004.md`](staging-1000-20261224-0004.md).

## In short

- **863 of 1,000 got into a match. On Dec 17 it was 323.**
- **The database still overloads while 1,000 people arrive in a minute, but nobody lost their account load or their PLAY to it.** They were told "busy" and got in on a later try. On Dec 17 it turned away 677 for good.
- **The other 137 were mostly the test's fault.** 48 met a staging address that wasn't ready yet. 89 were refused once at their lobby's door and never tried again, which the real app does. Both are fixed in the test.
- **A restore took 17 s and its undo 12 s**, on this small database.

## The 137 who didn't get in

| | Players | Why |
| --- | ---: | --- |
| Failed at once | 48 | An error that wasn't the game's own: 22 on their account (404), 26 on PLAY (25 got 404, one 503) |
| Stuck at the lobby's door | 89 | Their socket was refused once (82 with 503, 7 with 404), and the simulated player never tried again |

The run's log counts these 89 as finished, because they waited until their time was up. So "952 finished" there means 952 got a lobby's code.

**The 404s came from Cloudflare, before our code.**
- The game marks each answer with its own time, and its 404s carry a message. These had neither.
- They hit every arrival call at about the same rate, 2 in 100, including `/api/status`, which reads nothing.
- They faded out and stopped by 71 s. None came in the roughly 18,000 requests after that.
- Cloudflare counted about 29,260 requests reaching the staging Worker. The generator sent about 29,460, and 240 of those got these empty errors.

A new workers.dev address still spreading fits all of this. The body of those answers wasn't saved, so it isn't proven. The script had started the load after a single 200.

**The 82 sockets refused with 503 were the overloaded database.** The lobby reads the player's account as the socket opens, and answers 503 "busy" when that read is refused. Other calls got 224 empty 404s and only 9 empty 503s, so the address explains few of these 82. They are 9% of the tries, and friends and the tower were refused at the same rate. The app tries such a socket again within half a second, and its next few tries are at most 2 s apart. The simulated player was meant to try again and didn't.

## The 55.6 s queue

This isn't only the rule that bots fill a lobby after 60 s. At about 15 players a second, a lobby of 100 should fill in about 7 s.

PLAY gave out 952 codes: nine full lobbies and one of 52. The log shows the nine starting with 811 of their 900 players, and the missing 89 are the 89 refused sockets. Only the first lobby filled. The others waited out the minute for players who never came back, so half of everyone waited 55.6 s or more. The last lobby, with 52, is the 60 s rule working as meant. This run can't say how long real players would wait.

## Side by side

| | Dec 17 | Dec 24 |
| --- | ---: | ---: |
| Got into a match | 323 | **863** |
| Turned away for good by the overloaded database | 677 | **0** (89 more were refused once at the door, above) |
| Told "busy" on their account, then got in | not built yet | 133 answers; the slowest arrival took 21 s |
| Told "busy" on PLAY, then got in | not built yet | 92 players, p50 10.8 s, longest 26.2 s |
| `GET /api/me` p50 / p99 | 433 / 941 ms | 237 / 729 ms |
| `POST /api/play` p50 / p99 | 286 / 677 ms | 248 / 663 ms |
| PLAY to lobby p50 / p90 | 0.9 / 1.3 s | 0.9 / 4.4 s |
| Move round trip p50 / p90 / p99 | 42 / 60 / 104 ms | 50 / 81 / 152 ms |
| Removed for being away | 23 | 0 |
| Database statements in the busiest minute | about 33,100 | about 44,400 |

- The database did a third more work in its busiest minute than on Dec 17, and still refused 5% to 15% of each home call. Fewer statements per arrival, or read copies of the database, is still the way to 5,000.
- Home's friends, quests and tower were refused 316 times. The simulated player asks them once; the app asks up to three times.
- Moves: 2.7 times as many players, from one generator process at up to 90% of a core (two at 21% on Dec 17). Part of the difference may be the generator.

## The practice restore

| Step | Time | Accounts |
| --- | ---: | --- |
| One guest arrives after the noted minute | | 979 |
| Dry run | about 5 s | counts 1 since that minute |
| Restore | **17 s** | 979 → 978 |
| Undo | **12 s** | 978 → 979 |

The times include the script's own counts before and after. The live database is bigger, so its restore may take longer.

## What it cost

About **5 cents** at list prices, or nothing while the month is inside the plan's included usage. I had estimated 2 cents. From Cloudflare's analytics, 00:04 to 00:13: 43,386 database rows written (4.3 cents), 168,149 read (0.02 cents) and about 29,300 Worker requests (0.9 cents). Durable Objects weren't read; they were about 0.1 cents on Dec 17. Dec 17 wrote 17,541 rows, because most players never got in.

## What changed in the test

- `staging.sh up` waits until the address answers 20 asks at once, every 5 s, with no miss for two minutes.
- A simulated player whose socket is refused tries again. The report counts "busy" refusals apart, and players who never got in.
- An error that isn't the game's own answer says so.

These are tried with stand-ins only. A second staging run needs Eric's yes.

## Open

- Why Cloudflare counts about 2,850 rows written a minute in steady play, with almost no write statements.
- How long the queue is when refused players come back, as the app's do.
