Squads recorded for fair play (Eric, Dec 2: "Is there a smart way we can run it on all game modes PvP"). **Lane: full** (fair play, a Squads protocol path on the server, the DO's storage): `full-e2e`, an independent review. Decision: `docs/decisions/2026-12-02-squads-fairplay.md`.

**What it does**
- Every signed-in person's Squads pick (Relay move, Pairs pick, final vote) becomes a `FairMove` in 50 v 50's shape and goes in with their result (`writeReward` → `recordFairPlay`, mode `squads`, once a lobby), so the existing score, levels, pool, deep re-check and review page read it. No schema change: the existing `fairplay_matches` rows.
- **The judge** is Squads' own device work (`squads-fair.ts`; the lobby's `askFair`, `fairDue`): the board's top moves (the half's bot work when it has them, never a twin's), then each pick outside them scored from the position after it. A pick outside the top moves with no trusted score of its own is recorded at the top's lowest expected, a lower bound on its loss, unless that bound would read as a find. No protocol or app change: the same `botWork`/`botTop` jobs the bots use, ids `<key>/f/<n>[/<move>]`.
- **Never at the game's cost:** only idle devices take it (the bots' work goes first), it never unvouches a squad, a twin bot job never follows it, its wrong answers stop only that device's fair-play work (`fairStrikes`), and a device holding it is asked for the bots' work after the others in its tier.
- **Trust:** the pickers' own parties' devices are never asked; numbers resting on one of their devices never count, read as the job settled (`by`); with two other parties' devices up it waits for both (up to `answerMs`); a board no other party could judge isn't asked.
- **Skips:** a Stockfish token's lines (`engineToken`), blocks that took moves away (`power`), a teammate's same pick made first on screen (new core skip `teammate`, bots included; a same-millisecond tie hides neither), admins (Cheat lines never reach the server), people without an account, and a lobby a test control touched. No crowd (teammates see each other's picks); Squads has no premoves.
- **Storage:** the picks sit in the lobby record under their own key, `fair`, written only when picks were added or taken out, and a person's picks leave the record once their result is written.
- **A result waits** up to `SQUADS_LOBBY.fairHoldMs` (12 s, new) for its person's picks still with the judge (`fairOpen`), so a match's last half goes in with it; its XP and coins arrive up to that much later.

**The review's fixes** (`review/anticheat-squads`): M1, M2, m1 to m5 and the known gap, each with a test that fails without it (checked by running the new tests against the code before the fixes: all 13 new or changed checks failed there). Calls made (in the decision note): m2 ranks fair-holding devices last *within* each tier, since the tiers decide whose engine moves which bots; M2 leaves out every picker on the board together (one job serves the board), so two teammates in different parties no longer judge each other's board; M1's bound is left out when the top list is too flat to tell a miss from a find.

**Signals:** none changed, so no sim. With no crowd, the score reads strength, the no-crowd evidence and streaks: an engine user's 20 counted picks score about 16 (review), 10 about 7 (watch).

**Known:** someone who resigns before the half they're in is played has that half's pick judged after their result is written, so it's lost (one of the 25 to 35 picks a person makes in a match). Not merged into the 1 v 1 scorer (a later job unifies every mode).

**Conflicts to expect:** #1116 (`writeReward`/`writeRewardQueue` gain a trailing parameter each side; `connect` opts) and #1127 (`docs/areas/fairplay.md`). Both small.

**Checks changed (old → new):** no guard test edited.
- `squads-fairplay.test.ts` "asked of two parties' devices, it waits for both; when only their own party's answers, nothing is recorded" (the party's device asked second) → two checks: "their own party's devices are never asked, so a late answer from one can't take their picks off the record" (M2's Repro B: Sol alone asked, recorded on Sol's word) and "asked of two other parties' devices, it waits for both (up to answerMs); then one's word stands for them" (Sol and Tia).
- `squads-fairplay.test.ts` pure "…an unscored pick isn't recorded…" → "…an unscored pick is bounded by the top's lowest, recorded only as a miss…" (a one-move or flat top: still not recorded).
- `squads-fairplay.test.ts` pure "a teammate first: … picked before or at once" → "… picked before (not at the same moment)", with a same-millisecond tie.
- `squads-fairplay.test.ts` "a reward writes its person's picks first…": also checks the picks leave the record once written.
- `squads-fairplay.test.ts` fixture `pairsLobby`: everyone signed in (only accounts are recorded now); an optional second solo, Tia.
- `squads-lobby.test.ts` "placements write a result for signed-in people…": the resign reward's exact shape gains `queuedAt`.
- `e2e/squads.spec.ts` "fair play (Dec 2)": waited 180 s for five of Ann's picks, then 2 s, then she resigned; it failed on CI on this PR's earlier head (shard 7, both tries: "timed out waiting for five of Ann's picks"). The lobby's own pace is about 25 s a pick after a minute of votes: in the unit fixture, five picks took 132 to 217 s of lobby time over seeds 1 to 7. Now Bo plays too (no half waits out his clock), the test waits up to 240 s for three halves played with her pick (`SquadsClient.stats.played`, new: the server's `acted`), and she resigns the moment the third is played, so that pick is still with Bo's device and goes in only through the new hold. Still asserts at least 3 picks, all hers at loss 0. Test timeout 4 → 5 min.
- New: M1 in the lobby (a pick whose position after goes unjudged), m1 (fair strikes, bots' work kept), m2 (the bots' order), m3 (a twin's work), m5 (a guest; a pick judged after the result is written), the known gap (a resign with a pick still with the judge; the queue's hold and `heldUntil`).

**Ran:** typecheck; the Squads and fair-play unit suites (core `fairplay`, `duel-fairplay`; server `squads*`, `review-fable-b3-squads`, `delta-review-fable-b3-squads`, `fairplay*`; chess `squads*`): 27 files, 489 tests, all passing. E2E `e2e/squads.spec.ts` locally, both projects (phone skips it by design: "server only"): 3 passed on desktop (the party of two 13 s, the test lobby at the final 1.5 min, fair play 2.2 min). Before the e2e change, the fair play test failed the same way as on CI when run beside the others and passed alone in 2.4 min.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuMjRuM6U57PDc9BM2
