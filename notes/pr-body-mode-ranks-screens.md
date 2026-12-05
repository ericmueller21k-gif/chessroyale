# Ranked 50 v 50 and Squads on screen (R2)

The design's PR 5 (docs/ideas/mode-ranks.md, section 4), after #1252 put both ranks live. Lane: targeted (hub; screens with logic). The
server change is one read path: `/api/me` carries the mode ranks. Because `packages/server/src/api.ts` is a shared foundation, CI's e2e
plan runs **every spec** on this PR.

## What changed
- **The 50 v 50 podium:** the "— RP · ranks soon" box in your row now shows your rank change over your rank ("−6 RP" over "Gold II – 45"),
  or "Placement" over "1 of 3", "Placed", or "No change" over "Only bots". A solo game shows "— RP" over "Unranked". The box has one fixed
  width (100 px, or 84 px up to 400 px wide). On narrow phones your row also tightens a little, so "You · out at move N" stays whole from 360 px.
- **Squads:** a rank line under your squad's place on the knocked-out card and on the results ("Gold II – 45 (+18)", "Placement 2/3",
  "No rank change: only bot squads"). While the other squads are still being placed it says "Rank updates when every squad is placed",
  and the screen asks again every 5 s for up to 15 minutes (`MODE_RANK_WAIT`).
- **Profile card:** the 50 v 50 and Squads menu entries show that mode's tier, RP, peak, matches, 1st places and win rate. A mode whose
  rank is resting says "Not ranked right now" (this replaces "Coming soon"). Recent rows for 50 v 50 and Squads show their RP.
- **Home:** with 50 v 50 or Squads picked, the line under your name reads that mode's rank, its name first ("50 v 50 · Gold II – 45").
  Under 1024 px the mode's name sits on its own line, so the rank stays clear of "View profile". Each mode's leaves warn the way 1 v 1's do:
  from 5 marks, home's note says "Finish 50 v 50 matches to clear your leaves." and the line above PLAY says "2 more leaves lock 50 v 50
  for 24 h". At the lock, that line counts down and PLAY greys. 50 v 50 with bots is never locked.
- **Ladder:** all three tabs are live, each with its own ladder. The ladder opens on `?mode=` (kept on /ladder), else home's pick, else 1 v 1.
  A mode's columns show 1st places out of matches. From the key-size sheet: below 1280 px the computer's two extra columns are dropped,
  because at 1024 × 768 the names (1 v 1's too) had no room.
- **Handbook:** the 50 v 50 and Squads sections each gain a rank line and a leaving line, with every number taken from `MODE_RANKS` and `LEAVES`.
- **Server:** `/api/me` returns `crowdRank`, `squadsRank` and `modeLeaves`, each only while that mode's rank is recorded. These are read
  beside the profile's other reads, and the round-trip test still passes.
- The calls made are in `docs/decisions/2026-12-05-mode-ranks-screens.md`. `docs/areas/hub.md` and `ranked.md` are updated.

## Stills
Every key size, one sheet per screen, in `notes/assets/mode-ranks-screens/sheets/` (claude/director-notes): home with 50 v 50 picked
(with and without the note), home with Squads picked and locked, the profile card, the ladder, the podium and Squads' results. Phone and
laptop stills are beside them. The stills script is `scripts/screen-stills/mode-ranks.spec.ts`; it fakes the server's answers to show a
ranked player. The Squads still is a test lobby, so its line reads "Unranked match".

## Tests
- Unit: app, server and core: 417 files, 6,407 tests pass. New checks: the rank words and leave lines (`ranked-leaves.test.ts`), the
  ladder's mode (`ladder.test.ts`), the card's stats and rows' RP (`public-profile.test.ts`), the Handbook lines (`handbook.test.ts`),
  and `/api/me`'s mode entries (`mode-ranks-store.test.ts`).
- e2e (locally, phone and desktop): home-ranked, home-layout, home-card, home-polish, public-profile and profile all pass. squads-play's
  final and crowd's full 50 v 50 also pass.

## Checks changed or removed (old → new)
- `public-profile.spec.ts`, "the Ranked Standing menu": 50 v 50 and Squads said "Coming soon" → 50 v 50 shows its tier, RP, peak and
  stats, and Squads (resting in the demo) says "Not ranked right now", centered. The same-boxes checks are unchanged.
- `home-ranked.spec.ts`, "the season ladder": greyed 50 v 50 and Squads tabs with a "no ranks yet" note → all tabs "Ranked"; a tap picks
  50 v 50 (`?mode=50v50`, the "1st" column, your placement line), then 1 v 1 again.
- Added: home-ranked "50 v 50's and Squads' ranks on home (R2)"; crowd's podium rank box (fixed width, words whole, your row's middle
  whole from 360 px); squads-play's final results line.
- None of these guard a rule in `docs/rules/eric.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtEb2zx9KjNCEXwBdB
