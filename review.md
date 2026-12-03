# Ops review: HunChess at 1,000 and 10,000 players at once

Fable, Dec 3, 2026. `main` at `0a076cac`. No code changed, nothing run against a deployed server. Each number is
**measured** (the probes in `probes/`, output in `probes/results.txt`: node:sqlite standing in for D1, so plans and counts are
exact and times are optimistic), **counted** from the code, or **estimated**.

**Verdict.** 1,000 at once probably holds, with rounds stalling each evening (item 3). 10,000 does not hold for a day. Everything durable goes through one D1
database, and the last time it was pushed (staging, Oct 8) 3,823 of 5,000 players failed at sign-in. Nothing has been load-tested
since: ranked, Squads, XP, quests, the ledger, the ban gate, the town and the Weekly Cup all came after.

## 1. The gaping issues, worst first

1. **D1 fills up and then every write fails.** Nothing deletes `results`, `ledger` or quest rows, and fair play stores every judged
   pick of every player of every match (`fairplay.ts:828`). Measured: one 50 v 50 result adds 2.1 KB kept for good and 9.8 KB of
   picks kept 3 days (30 if flagged). At six busy hours a day, D1's 10 GB cap is reached in about **5 days at 10,000** and about
   **6 months at 1,000**. Cloudflare doesn't raise the cap, and no page or alert shows the database's size. Probe: `ops-review-d1`, part D.
2. **One single-threaded D1 carries every match's end.** Measured: a player's 50 v 50 result is 33 D1 calls, 52 statements and
   28 writes, one after another (`lobby-do.ts:960`), so a 100-person match is about 3,300 round trips. Counted at 10,000 in
   50 v 50: about 580 statements and 310 writes a second for results alone, beside one session read and one ban read a minute per
   player per Worker isolate (`presence.ts:77`, `ban-gate.ts:103`; the session cache went from 10 minutes to 1 on Dec 3) and 26
   statements per app load (`/api/me`, measured). Estimate: it chokes between 2,000 and 5,000 players. Results then wait in each
   lobby for 24 hours and are dropped (`Lobby.resultsLost`). The amplifier from Oct 8 is still there: `accounts.ts:489` reads a
   slow D1 as "no schema" and every isolate and Durable Object sends a 235-statement transaction (measured). Probe: parts A and D.
3. **The engine server is one Stockfish with an unbounded line.** `max_instances: 2` means `engine-1` for every match and
   `fairplay-1`, not two match engines (`engine.ts:195`). It runs one search at a time and never drops a search its caller gave up
   on (`engine/server.mjs:78`). Counted: 3 s a re-check is 1,200 an hour, against about 1,600 an hour asked for at 1,000 players (the docs' own estimate).
   Each lobby waits up to 12 s per re-check (`lobby-do.ts:678`), so rounds stall from about **750 players**. The 3,000 daily
   budget (`engine.ts:76`) resets at 00:00 UTC, 7 pm Eastern: at 10,000 it is spent in about 11 minutes, leaves 2.5 hours of
   abandoned searches running, and the Hidden Boss's moves (same instance, 15 s limit) wait behind them, so his fights end with
   no result. After that the server judge is off until the next evening.
4. **The live hub is one object for eight jobs** (`live-hub.ts:21`): presence, the live line, every lobby's report (a storage
   write each, `:131`), both chats, every town pawn's 5-second beat, the park tables and the Hidden Boss's room. Its own CPU is
   fine (measured: 0.03 ms a beat at 5,000 pawns), but each beat answers 21 KB (measured), and `firstSighting` calls it directly
   once a minute per player per isolate, not once per visit (`presence.ts:95`). Estimate at 10,000 online: 800 to 1,000 calls a
   second, the edge of one object, never tested (the load script has no town). Every 5 minutes its `counts()` waits on a full scan
   of `results` (`live.ts:185`, `live-hub.ts:153`; measured: a scan, about 0.25 s per 3 million rows here, growing forever), which
   also blocks D1. In the town, everyone is shown the same first 100 pawns (`town-here.ts:157`) and the 5,001st is silently in no
   town (`:87`). Probe: `ops-review-hub`.
5. **Guest accounts grow without bound.** Every request to `/api/me` without a cookie makes an account (`api.ts:528`). The purge
   erases 100 per run, 9,600 a day (`settings.ts:4933`). Past that many new visitors a day the backlog grows unseen. A loop of
   cookieless requests makes up to 10,000 accounts a minute per address per isolate (`settings.ts:5011`); only sign-in has an edge
   limit (`wrangler.jsonc:75`).
6. **A profile page scans every account.** `GET /api/profile/ID` counts all rated users twice (`accounts.ts:1539`, `:1541`; measured:
   a full scan, about 0.1 s at 300,000 accounts here), and guests are accounts. `/api/me` reads all of a player's results with no
   limit (`accounts.ts:1311`).
7. **What breaks unseen.** Pages fire only for errors on the play routes and inside Durable Objects (`settings.ts:5102`): sign-in
   500s (Oct 8's failure) and a live hub too busy to answer page nobody. A page needs two checks 15 minutes apart. The pager is the same Worker, cron and D1 it watches,
   and with `ALERT_WEBHOOK` unset it says nothing. Nothing watches D1's size or speed, the engine's line, the guest backlog, or the
   cron's last jobs, which share one invocation's budget with about twenty others (`index.ts:126`).
8. **Backups are Cloudflare's Time Travel and nothing else.** The restore drill is still ROADMAP item 6, and there is no copy off
   Cloudflare. A restore would bring back deleted accounts and undo coins that Stripe already charged for, with no written step to
   redo either. Every merge to `main` reconnects every player at once.
9. **Costs that outrun players.** The `results` scan reads the whole table twice every 5 minutes, so it grows with history:
   estimated $17 a day at 30 million rows. `last_seen` is written for every online account every minute (`live.ts:459`): estimated
   $40 a day at 10,000 around the clock.

## 2. Promised, not done

- **ops.md, "Built for surges (measured with simulated players on staging)".** The measurement is Oct 8's: 1,000 passed on a warm
  database, 5,000 lost 76%, 10,000 was never run, and the script plays guests in Crowd only.
- **ops.md, "ops load-tests with the gate on before launch"** (the ban gate, line 217). Not done, and Dec 3 doubled that cost.
- **"Servers are busy, you're in line" at 20,000** (`settings.ts:4987`). It counts only lobbies that report to the hub. Ranked
  1 v 1 games, the town and solo play are never counted, and with the hub down the matchmaker keeps its last number
  (`matchmaker.ts:203`).
- **"Re-checks the close calls that decide cuts."** True for the first 3,000 a day. ops.md's "`max_instances` 2" reads as two.
- **Privacy page: a guest is deleted after 90 days unused.** Capped at 9,600 a day. **"Backups are kept for up to 30 days, and
  after that what you deleted is gone":** nothing says a restore deletes it again.
- **Rate limits "per address, per account".** Per isolate, so the real limit is that times a number nobody knows.
- **ROADMAP 5, `RUNBOOK.md`,** doesn't exist. Item 3's alerts "email Eric"; they post to Discord, if the webhook is set.

## 3. What doesn't earn its place, and what's missing

**Doesn't earn it:** every pick of every unflagged match in D1; `last_seen` to D1 every minute; a table scan for home's "games
played today" while the other player counts are hidden; the per-minute `arrive` call; a pager inside what it watches.

**Missing:** a load test of today's game (signed-in, ranked 1 v 1, town beats, results with rewards) at 1,000, 5,000 and 10,000 on
staging; retention or an archive for `results` and `ledger`, with D1's size on the health view; a check from outside Cloudflare,
and Cloudflare's own notifications for D1, errors and billing; an edge rate limit on guest creation; a cap on the engine's line
and a search dropped when its caller leaves; the restore drill and the runbook; gradual deploys.

## 4. The one change first

**Shrink what a match's end writes to D1.** Keep the judged picks out of it (in R2, or only for flagged matches) and write each
player's result as one batch. That removes about 80% of the database's growth and of the bytes written (9.8 of 11.9 KB a result,
measured) and turns 33 round trips a player into one, on the path every match's end takes. Fix `accounts.ts:489` in the same PR: it is one line. Then run the staging test
again before believing any number here, mine included.
