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
