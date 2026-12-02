# Points back from a cheater (Opus, xhigh, alone; the `fairplay` + `ranked` lanes; FULL lane)

**Eric, Dec 1:** "we need to put in a way to give players back. If a cheater was detected, we have all their matches recorded, and we need
to give back points lost to players... they'll get a message that just says a recent player was flagged for unfair play, and you've
been rewarded back some points. We won't tell them who."

Read `CLAUDE.md`, `.claude/agents/fairplay.md`, `.claude/agents/ranked.md`, `docs/areas/fairplay.md`, `docs/areas/ranked.md` (1 v 1 and
"Mode ranks"), and how a ban is decided (`packages/server/src/fairplay.ts` `setCase`, the review page) and how a ranked result is stored
(`recordDuel`, `ranked_1v1`, `results`, `ranked_modes`).

**The rules (the director's calls; write each in the decision note):**
1. **When:** a fair-play **ban** (a person's decision on `/admin/fairplay`, never a flag or an automatic suspicion) gives points back.
   Unbanned on appeal: the points given stay given (no clawback; the honest player did nothing wrong).
2. **Which matches:** every **ranked** match the banned player played in the evidence window (the matches fair play kept for the case),
   or from the first flagged match on if that's earlier; not casual, not boss battles. 1 v 1 now; 50 v 50 and Squads through the same
   path once their ranks are live (`MODE_RANKS_LIVE`), each match's own `rp`.
3. **What comes back:** each opponent who **lost** rank points in such a match gets exactly those points back (the match's stored RP
   change for them, never a recomputation), once per match (keyed, so a second ban decision or a retry can't pay twice). Their hidden
   rating: leave it (it settles by itself over the next games; say why). Placements: a placement match against the cheater no longer
   counts against them if that's simple; otherwise just the RP. Their win/loss record stays as played.
4. **The message:** on their next visit, once: "A recent opponent was found playing unfairly. You've been given back N rank points."
   (N summed over matches; per mode if more than one). Never the cheater's name or which match. Shown where the app shows such notices
   today (reuse an existing notice), dismissed with OK.
5. **Records:** each give-back stored (who, how many, which mode, when; for the account's data download; deleted with the account);
   `/admin/fairplay` shows the total given back for a case.
6. **Gate:** `PAUSE_POINTS_BACK` kill switch; the give-back runs in the ban's own write or a queued job that retries, never lost.

**Prove it:** unit tests (a ban gives back exactly each lost match's RP, once; a match the honest player won gives nothing; a second ban
decision or a retry pays nothing more; unban keeps them; the message once; account data); the fair-play e2e (`e2e/fairplay.spec.ts`: a ban
on the review page, the opponent's notice); typecheck. No fuzz.

**Lane: FULL** (ranks, stored data, fair play). The director adds `full-e2e`, an independent review, a delta re-review.

**Finish:** push to `claude/points-back`; decision note `docs/decisions/2026-12-01-points-back.md` (under 250 words); area pages; the
privacy policy's line for the new record (in `Legal.tsx` or, if the Handbook has landed, its privacy section). PR body to
`notes/pr-body.md` on your branch (under 40 lines). Don't open the PR or wait on CI. Commits end with only `Claude-Session: <your session
URL>`, no model name. American English.

**Rank Shield (Eric, Dec 2; folds into this job):** "some sort of rank guarantee - we promise all points lost through ill ways will be
rewarded back, and so it paints it as a 'risk free' worry free way of playing, we could even add another layer that new accounts don't
budge your rating as much if you lose, either because of cheating concerns or smurfing". Research (director, Dec 2): chess.com and
Lichess both refund points lost to banned cheaters, with limits (Lichess: not for provisional ratings, reduced if you've climbed since,
never more than 150; chess.com: recent games only, sometimes delayed or missed). So the promise is ours by being complete:
1. **Every point lost to a player later confirmed as a cheater comes back:** no cap, no time limit, provisional or not (simplest rule:
   the points lost in those games are added back; say if a cap is needed to stop inflation, with numbers).
2. **Pool games are undone on release** (the AntiCheat pool; `notes/briefs/anticheat-unify.md`).
3. **New accounts move your rating less when you lose to them** (smurfs and fresh cheaters): the rating math already damps games
   against high-deviation opponents; make it explicit (e.g. a loss to an account with fewer than N rated games counts at a fraction),
   with the sim's numbers.
4. **A name and one plain line** for the Handbook's Chess first and the ranked screen: "Rank Shield" (director's pick; Eric may
   rename), e.g. "Rank Shield: if you lose rating to a cheater, you get every point back." (`docs/rules/writing.md`).

**Renamed Rank Protection (Eric, Dec 2):** "Rank Protection - your line plus something about new accounts, mention 2 things, less lost for
new accounts, and we try to avoid pairing proven accounts with new ones. New pairs with new even if rank disparity is higher between them.
We never want you to feel like you lost ranked points unfairly (add this line but make it stronger)". So the job adds:
- **Matchmaking (with the `ranked` lane):** new accounts (fewer than N rated games) are paired with other new accounts whenever the queue
  allows, with a wider rating window between them; established accounts face new ones only when nothing else is near. Measure queue times.
- **The player-facing text** (Chess first in the Handbook, and the ranked screen's info), the director's draft for Eric:
  > **Rank Protection.** If you lose rating to a player we later confirm was cheating, you get every point back. New accounts are paired
  > with other new accounts whenever possible, even across a bigger rating gap, and if you do lose to a new account, it costs you fewer
  > points. Every ranked point you lose should be lost fairly, and if it wasn't, we give it back.

**Dec 2 update (the director): build it on HunChess AntiCheat.** #1139 (`claude/anticheat-unify`, not merged yet, under review) adds
`packages/anticheat` and the hook this job pays out from: `anticheat_events` with `undone` (each pool game a release undid), `confirmed`
(each ban) and `lifted`. Branch `claude/rank-protection` from `origin/claude/anticheat-unify`; merge origin/main in once #1139 lands.
Name it **Rank Protection** everywhere players see it, with Eric's line (in `notes/briefs/points-back.md` above, or the summary:
"If you lose rating to a player we later confirm was cheating, you get every point back. New accounts are paired with other new accounts
whenever possible, even across a bigger rating gap, and if you do lose to a new account, it costs you fewer points. Every ranked point
you lose should be lost fairly, and if it wasn't, we give it back."). Every mode with ranked points, not only 1 v 1. Any sim runs on
GitHub Actions (batch.yml if on main, else a temporary workflow on your branch, removed before you finish), never your box.
