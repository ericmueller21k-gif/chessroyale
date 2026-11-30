## Mode ranks PR 3: 50 v 50 recorded (FULL lane: stored data, a migration, accounts)

The design's PR 3 (`docs/ideas/mode-ranks.md`); calls in `docs/decisions/2026-11-30-mode-ranks-pr3.md`; how it works in
`docs/areas/ranked.md`, "Mode ranks". No screens (PR 5), no Squads (PR 4), no backfill (everyone starts at Placement 0/3).

**How it's gated:** `MODE_RANKS_LIVE.crowd` (settings.ts) is **off**: players' 50 v 50 ranks aren't read, written or shown until
the director turns it on after `engine` and `fairplay` look. A test server (`TEST_SWITCHES` "1", the e2e suite) always records it.
The new kill switch `PAUSE_MODE_RANKS` rests it everywhere (no join read, no write, no ladder/profile/result view).

**What's stored:**
- `ranked_modes` (user_id, mode, rating, rd, games, wins, ladder, peak, last_at, last_match; PK (user_id, mode); partial index
  `ranked_modes_board`) and `results.rp` (NULL on every older row). In `ACCOUNT_STORES` (download, delete), a guest's merge,
  `SCHEMA_COLUMNS` pinned, the privacy policy's "50 v 50 (ranked)" entry.
- The join snapshot (`LobbyRecord.modes`: each person's rating as read at their seat), the fresh-row compare-and-set write in the
  result's own batch (`recordCrowdResult`; as `recordDuel`), a leave's fee and mark (mode "crowd"; 1 v 1's lockouts read 1 v 1's
  marks only), the leaver's bot at their level, each person's per-cut windows keyed by the cut's move (core `PlayerState.perMoveAt`).
- Reads for PR 5: `GET /api/ladder?mode=50v50`, the public profile's `crowdRank` and recent rows' `rp`, `GET /api/xp?game=`'s `rank`.

**Player-visible:** nothing while off (the privacy policy's new entry and its lines on the profile and deleting do show).

**Checks changed (old → new):**
- `core/test/mode-ranks.test.ts`: the seat helper builds keyed windows from a plain list (was a list of numbers plus whole-match
  `moves`); the pair-score cases rebuilt on it, same expectations; + a missing window is no score, + the window's own move count.
- `server/test/account-data.test.ts`, SCHEMA_COLUMNS: + `ranked_modes`, `results` + `rp`.
- `server/test/purchases.test.ts`, the live schema's migration: kept results gain `rp: null` (as `forms_beaten` did).
- New: `chess/test/crowd.test.ts` (each person's windows), `server/test/mode-ranks-store.test.ts` (the write: retry, two matches in
  either order, `last_at`, a record that keeps changing; leaves; hold; entrants; account data; ladder; profile; results answer;
  migration and index plans), `server/test/lobby-do-mode-ranks.test.ts` (the join read; `writeResult`), `server/test/resign.test.ts`
  (the leaver's bot), `e2e/matchmaking.spec.ts` (two players online, one resigns: stored rank, mark, the results answer).
- No guard in `docs/rules/eric.md` changed.

**For review:** the CAS guard (`ranked_modes.last_match`), `crowdEntrantsOf` (leaver places mid-match), `marksOf`'s mode filter.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRujKwnhr66V86a4SKN
