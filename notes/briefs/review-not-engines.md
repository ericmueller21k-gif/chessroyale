# Review: win trading, second accounts, opponents who stayed

Read the top of `notes/briefs/rules-common.md` first, then CLAUDE.md on main ("Treat this repo as private"). Branch claude/anticheat-not-engines at 80e43f42cfcb45722c067544becc63bd650b5a9f: three commits on main bf6a4b09f. PR text: `notes/pr-body-not-engines.md`. Full lane: this moves rank points and can limit an account. One careful pass, no fuzz marathons.

1. **fb7f5fac4, opponents who stayed.** Who counts as an opponent when people leave, were cut, or time out: try to lose or gain points you shouldn't, on both sides. Ties, everybody leaving, bots' seats, parties, a reconnect.
2. **521733dba, one-sided pairs.** Can two honest friends who often meet, or a strong and a weak player in a small queue, be marked? Can a real win-trading pair stay under it by alternating? What it does to the account, and that it's undone when cleared.
3. **80e43f42c, shared device.** Families, roommates, a school computer, a guest who later signs up. What is stored, for how long, and that the privacy page says it. Then the new part in `rank-protection.ts` (points given back after a ban) and the kept `reported` and `pairs` tabs in `admin.ts`.
4. **All three:** stored data (migrations run on a filled database, old rows, an undone deploy), a request's cost in D1 rows, and that nothing a flagged player reads is untrue or says how it was noticed. New player-facing text has its five translations.
5. Which checks changed, old to new: does one that guards `docs/rules/eric.md` say less than before?

Write the findings to `notes/review-not-engines.md` on claude/director-notes if your session can push there, else on your own branch review/not-engines: file:line, the steps, what happens, how bad, the smallest fix. Probes that fail go on review/not-engines. Then send the director (session_01JuCWRvS8s1R844zXALBNfq) and the author (session_01JuCWRs42FjvAVhBM1dZM31) SHIP, SHIP AFTER FIXES or NOT YET, with the list. Fix nothing on the author's branch.
