# Brief: turn on ranked 50 v 50 and Squads (job R1), Dec 5

Eric, Dec 5: "Why isn't 50v50 and squad ranked on? ... There's no non-ranked modes available right now. Everything's just ranked by
default so whatever we got to do to get those up and running. We should be able to reuse a lot of the same logic and code from the 1v1
ranked." Model Opus, effort xhigh (ranked, stored data, fair play: a bug could cost a player's rank), full lane (`full-e2e`).

Built already (PRs 1-4, Nov 30; docs/ideas/mode-ranks.md, docs/areas/ranked.md "Mode ranks", decisions 2026-11-30-mode-ranks-pr3/pr4):
both modes record on test servers; `MODE_RANKS_LIVE` (packages/core/src/settings.ts) is off for players. Do, in one PR on your branch:

1. **Audit pass 3 #1** (packages/core/src/mode-ranks.ts `crowdLastPlace`, `modePoints`): a lone finisher (others left) or an all-tied
   field is both first and last, and `finish.last` clamps their RP to 0. Nobody is last unless someone real finished strictly ahead; and
   first always wins over last. Unit tests for both cases.
2. **Audit pass 3 #2** (`seedModeRating`): 50 v 50 and Squads seed from `users.rating` (farmable in casual play). Seed as 1 v 1 does since
   Dec 3 (docs/decisions/2026-12-03-ranked-farming.md, server ranked.ts rankedRecordOf): from verified ranked records only, else the start.
   Drop `seedRating` if nothing else uses it.
3. **50 v 50 leaves:** marks are kept but nothing reads them (ranked.md: "a follow-up before ranked 50 v 50 goes live"). Give 50 v 50
   1 v 1's lockouts and escalation from its own marks, reusing 1 v 1's code with the mode as a parameter (settings in one place). Squads:
   check its leave path matches; reuse, don't copy.
4. **Risk 1, the judge's scores** (design: "no ranked launch until scoring is trustworthy"): read #1249 (judge verify-after, branch
   claude/judge-verify-after, notes/design-judge-verify-after.md) and say in the decision note what 50 v 50 RP rests on once it lands, and
   whether anything else must hold. Don't redo #1249's work.
5. Squads' gate was "the director's look": the director has looked (PR 4's review had no blockers). N1 of PR 4 (Eric's last-place rule
   for Squads) — apply #1's rule the same way to both.
6. Turn `MODE_RANKS_LIVE` on for both. `PAUSE_MODE_RANKS` stays the kill switch. Update docs/areas/ranked.md, the decision note
   (docs/decisions/2026-12-05-mode-ranks-live.md, about 10 lines), the handbook generator if it quotes the switch.

Screens (design section 4, PR 5) are job R2, a separate helper (hub, mockup first): not here. Prove with typecheck, the unit tests of
core and server, and the ranked/crowd/squads e2e specs locally. Push at each real step; write the PR body to notes/pr-body-mode-ranks-live.md
on claude/director-notes; report. Don't open the PR.
