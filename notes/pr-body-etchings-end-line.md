**The end page's "Item etchings" line shows after a 1 v 1.** Follow-up to #1925; merge after it.

**Cause:** the profile is read again as a 1 v 1's outcome comes. The end page then compared the server's counts with a profile that already had
this game's in it, saw no difference and drew no line. It happened on the first 1 v 1 since the app opened.

**Fix, in one place:** `refreshProfile` (`account.ts`) holds each etching's count from before its first read since the end page last asked, and the
end page compares with those (`etchingsBefore`). `duel.ts` is unchanged.

**The other modes, by reading the code**
- 50 v 50 and Squads read the profile only as the XP comes. An end page already open was right; one drawn later would have missed the line.
- Online raids read it once more for a boss token, which could lose the line now and then.
- Solo games (solo boss, tower, town bots) add nothing to etchings, so they have no line.

**Player-visible:** only for admins while `TRACKERS.enabled` is false. An etching made since the last end page also has its first game's line.

**Left as it was:** a game left without its end page can be added to the next game's numbers.

**Tests**
- New: `packages/app/test/end-etchings.test.ts` (3 tests; all fail without the fix).
- Changed: `e2e/scoresheets.spec.ts`, the 1 v 1. Old: `/api/scoresheets` answered one count higher so the line showed. New: the real server's
  counts, and the window must say "+2".
- Changed: `e2e/crate-banner.spec.ts`, a bonus crate held from before: 320 × 568 → 360 × 640, the smallest of the 8 real sizes (Eric, Dec 29).
- Lane: targeted. Specs: scoresheets, crate-banner, and those `e2e/areas.json` picks for `account.ts`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu5gXRUCcv2ESVPnhj
