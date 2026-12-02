Squads recorded for fair play (Eric, Dec 2: "Is there a smart way we can run it on all game modes PvP"). **Lane: full** (fair play, a Squads protocol path on the server, the DO's storage): `full-e2e`, an independent review. Decision: `docs/decisions/2026-12-02-squads-fairplay.md`.

**What it does**
- Every person's Squads pick (Relay move, Pairs pick, final vote) becomes a `FairMove` in 50 v 50's shape and goes in with their result (`writeReward` → `recordFairPlay`, mode `squads`, once a lobby), so the existing score, levels, pool, deep re-check and review page read it. No schema change: the existing `fairplay_matches` rows.
- **The judge** is Squads' own device work (`squads-fair.ts`; the lobby's `askFair`, `fairDue`): the board's top moves (the half's bot work when it has them), then each pick outside them scored from the position after it. No protocol or app change: the same `botWork`/`botTop` jobs the bots use, ids `<key>/f/<n>[/<move>]`.
- **Never at the game's cost:** only idle devices take it (the bots' work goes first), it never unvouches a squad, and a twin bot job never follows it.
- **Trust:** numbers resting on the picker's own party's devices alone never count (`trustedFor`); with two parties' devices up it waits for both (up to `answerMs`); a pick no other party could judge isn't asked.
- **Skips:** a Stockfish token's lines (`engineToken`), blocks that took moves away (`power`), a teammate's same pick made first on screen (new core skip `teammate`, bots included), admins (Cheat lines never reach the server), and a lobby a test control touched. No crowd (teammates see each other's picks); Squads has no premoves.
- **Storage:** the picks sit in the lobby record under their own key, `fair`, written only when picks were added (as 50 v 50's).

**Signals:** none changed, so no sim. With no crowd, the score reads strength, the no-crowd evidence and streaks: an engine user's 20 counted picks score about 16 (review), 10 about 7 (watch).

**Known:** a result written as a match ends can miss its last half's picks. Not merged into the 1 v 1 scorer (a later job unifies every mode).

**Conflicts to expect:** #1116 (`writeReward`/`writeRewardQueue` gain a trailing parameter each side; `connect` opts) and #1127 (`docs/areas/fairplay.md`). Both small.

**Checks changed (old → new):** none changed or removed; no guard test edited. New: `squads-fairplay.test.ts` (16), a DO storage test in `squads-do.test.ts`, core `fairplay.test.ts` "teammate", e2e `squads.spec.ts` "fair play (Dec 2)" (a real lobby's picks judged on another player's device, written as the player resigns, on the case page as squads).

**Ran:** typecheck; core and server unit suites (all passing); e2e `squads.spec.ts` (desktop) locally: RESULT.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRugmA3WL8jQYBykyrn
