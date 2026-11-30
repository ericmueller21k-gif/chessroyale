Mode ranks PR 4: Squads recorded (off for players until the director's look). FULL lane: please add `full-e2e`.

**What changed**
- **Stored:** Squads' rank in `ranked_modes` (mode "squads"; no new table or column), written in the reward's own batch with the same
  compare-and-set as 50 v 50 (`recordCrowdResult` is now `recordModeResult`, mode-generic). `results.rp` and `ranked` on counted rows,
  leave marks in `ranked_conduct` (mode "squads"). Download, delete and a guest's merge already cover every mode (tested for Squads).
- **Gated:** `MODE_RANKS_LIVE.squads` (off), test servers record, `PAUSE_MODE_RANKS` rests it.
- **The read:** each person's Squads record at a new seat's hello (waiting only), kept once, one per account (`SquadsRecord.modes`).
- **Bots:** ranked fill bots at their people's mean (`squadFillBotSkill`); a person's seat a bot plays at theirs (`seatBotSkill`).
- **The write:** each reward carries its time (`at`); a ranked reward **waits in the queue** until its place can be compared with every
  other squad with people (at most the rest of its round). Leaves once the bracket is drawn: `worstPlacement`, fee, mark; teammates keep
  the squad's place. A squad on its own party's word (`unvouched`) isn't ranked.
- **Shown:** `GET /api/ladder?mode=squads`, the profile's `squadsRank` (each mode's entry and `rp` only while it's recorded),
  `/api/xp?game=CODE`'s `rank` (`mode: "squads"`). The privacy policy's ranked entry covers Squads. No screens (PR 5).
- **#1111's N1:** `recordResult` throws on a rank part it can't key; a bad code goes to one plain write. **N2:** `keepModeSeat` keeps
  none once the match has begun, and one record per account.

**Player-visible:** nothing for players (off). On a test server: Squads rows say "Ranked" when counted; a Squads result's time is its
placement's, not its write's.

**Calls:** `docs/decisions/2026-11-30-mode-ranks-pr4.md` (9). Docs: `ranked.md`, `squads.md`, `ops.md`, `DEPLOY.md`, the design's row.

**Tests:** new `packages/server/test/squads-mode-ranks.test.ts` (20: read, bots, the write's retry, either order, shares, a squad of
one, leaver, the wait, not counted, the object's read, N1, ladder, profile, results answer, account data); `resign.test.ts` +1 (N2);
`e2e/squads.spec.ts` +1 (two solos, a leave mid-bracket: its mark, the answer). Typecheck; server, core and app units (5554) pass.

**Changed checks (old → new), none removed; no guard in `docs/rules/eric.md` touched:**
- `resign.test.ts`, "a ranked 50 v 50 … leaver's seat": seats kept after `crowd(3)` reached play → kept as they sit down, before it
  (N2 now refuses a seat kept after the match begins).
- `squads-lobby.test.ts`, "placements write a result…": the leaver's reward `toEqual` → the same plus `at: L.now`.

No sim rerun: the math is untouched (core `mode-ranks.ts` only widens `ModeRankResult.mode`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsSPAKCfk8BcsWebQg
