# Review: Rank Protection (#1143, `ae8f0694..701634c0`), Dec 2

Read-only, full lane. Re-read at the merge `94d5f270`: main's changes touch no Rank Protection path (`account-data.ts` gains
the guests' 50 v 50 store, after `rankProtection`), so every finding stands. Probes ran as scratch tests in a detached worktree (P1–P5; none pushed). The core is sound: the
ban's own write lists what's owed, paying is keyed and nonce-guarded (P5: a second run that read the same list pays
nothing), a lifted ban keeps what was paid, deleting works both ways, and the schema upgrade is hashed. These need work:

1. **High: "you get every point back" doesn't hold after 30 days.** `purgeDuelGames` deletes 1 v 1 games older than 30
   days unless a player in them has an open case at that moment. Case: C beats Ann on Nov 1 (−18); C's case opens Dec 5;
   the Nov 1 game was deleted about Dec 1; C is banned Dec 6 and Ann gets 0. The Handbook and the Ranks pop-up promise
   every point. Fix: keep a slim row for every ranked game (id, both ids, `ended_at`, both points), for example by
   clearing `moves`/`times` at 30 days instead of deleting the row, or change the line before it ships.
2. **High before 50 v 50 ranks go live: the whole-loss rule is wrong.** A 50 v 50 result is the average of one pair per
   real opponent, so a cheater costs each player one pair: about 2 × 20 / opponents, under 1 RP in a full lobby. The rule
   pays the whole loss (often 10 RP or more, many times that share), mints an estimated 250–500 RP per match a cheater
   wins, and is farmable. P2: a party member of the cheater (never measured against them) got all 14 RP back, so a player can queue
   with a throwaway cheater and keep every gain while their losses come back. It also skips players ahead of the cheater
   who lost the score part to them. P3: with two banned players in one match, lifting the first ban before paying
   deletes the row the second ban still owes (paid 0, owed 10). Fix: exclude the cheater's party now; before going live,
   pay the pair's share (store `ModeChange.opponents` on the result and pay `ceil(−rp / opponents)` to each player outside
   the party whose pair with the cheater was below ½), and key rows by cheater with a separate paid-once key.
3. **Medium: points lost below Wood 5 0 are paid in full.** The stored points are the raw change, before the ladder's
   floor. P1: Ann at 3 RP loses a game stored as −21, her ladder goes to 0, and the give-back takes her to 21 (18 RP
   she never lost). New accounts sit low and now meet fresh cheaters first, so this is where it happens. Fix: in core
   `rankedGame` and `modeMatch`, `points = Math.max(points, -ladder)` before applying, so the stored and shown points are
   the real change. That's one line each, plus a test.
4. **Medium: a pooled new account loses the resident fallback.** P4: a pooled account with 3 games waits 25 s, a resident
   and an established player join, and the result is `resident-estab`, while the pooled account waits on (before this
   PR: `pooledNew-resident`). A resident is "lonely" only with no established player in range, so in a busy queue a fresh
   cheater in the pool waits until it gives up, which makes the silent pool visible. Fix: in `queue.ts`, send no `games`
   for pooled or resident tickets, so the pool's own rules pair them.
5. **Medium: newcomers carry the cost, and the sim doesn't show it.** New-meets-new puts smurfs and fresh cheaters
   against honest newcomers (at the report's stated mix, from about 2% to about 25% of their games), mostly in placements, where
   nothing is given back (a placement loss lowers the placed rank through the hidden rating). The report measures only
   established players. Its returning players are drawn from everyone, fresh accounts included, so new accounts are
   about a third of the simulated queue, not the 8% it states. Its new-account waits (7–12 s median) are optimistic;
   with a realistic share most will wait the full 20 s. Fix: model a new account's first 10 games as one session and
   report newcomers' games against smurfs and cheaters. Give back placement losses to a banned player (re-place from the
   hidden rating without that game's step, or a flat `perGame`). The half loss also applies when both are new, which
   inflates new accounts (wins count in full, losses at half); limit it to an established loser.
6. **Medium (tests): nothing guards pay-once against a concurrent run.** Revert-probes: removing the nonce gate on the
   ladder update, or `paid_at IS NULL` on the mark, leaves all 11 tests green; only P5 (a run with a stale due list)
   fails. Removing the person's-ban check fails 1 of 11, so that guard holds. Fix: add P5 to `rank-protection.test.ts`.
7. **Low: late writes are never listed.** A 1 v 1 game whose record retries past the ban (up to 24 h) or a 50 v 50
   result retried later isn't listed. Fix: the 15-minute run re-lists (`INSERT OR IGNORE`) bans decided in the last 24 h.
8. **Low: the size of a run.** A run pays up to 200 rows, each a batch and a read (about 800 D1 statements), before the
   rest of the schedule, and about 16 s inside the review page's POST. D1 caps the queries an invocation can make (1,000 on
   Workers Paid, as far as I know), so check this. Fix: put about 25 rows' statements in one batch (each is self-guarded) with one read-back, and run it
   after the other jobs.
9. **Low: a release can overwrite a give-back.** `closePool` reads the snapshot, then writes the ladder from it. A
   give-back paid in between is marked paid but lost. Fix: restore from the row inside the batch, before the DELETE.
10. **Note: who it was is inferable.** The notice never says. The profile's last 5 games show each opponent and their
    points, and the download lists each give-back's exact points with one time per ban. That's inherent to exact refunds.
    Summing the download per mode per day would hide it.

**eric.md:** nothing broken. The notice is a sheet over the screen; the Ranks pop-up's line is static. **The 280 → 350
cap** isn't Eric's rule (in neither `eric.md` nor `writing.md`). It's the director's guard on its own Dec 1 text, under
Eric's "trim down the handbook to just fewer words" (`2026-12-01-handbook.md`). Chess first is now 345 words (69 new),
5 under the new cap, and the test's name still says "about 250". It's the director's call. I'd keep the Handbook's
point to the `cheaters` line alone, since the Ranks pop-up has the rest.
