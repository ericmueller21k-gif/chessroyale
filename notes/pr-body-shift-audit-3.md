Shift audit 3: the end screens, the tower between floors, the shop, settings, profile and sign-in

## What changed
Docs only. The screens audits 1 and 2 didn't cover were swept at every key size (`KEY_SIZES`), each box sampled every 100 ms as the
screen did its thing (#1366's throwaway sweep, not in the PR):
- the end screens: Boss alone (won and lost), a raid, a 50 v 50 (resigned; removed for being away), a 1 v 1 (resigned, placement box),
  Squads (the final's results), a tower floor won; counters, coins, quests and ranks filling in;
- the Battle Tower: the clerk's card, Start, the floor's loading and walk-in, back in the floor room after the result;
- the God King battle's dock, banners and bar from a battle's start to its end;
- the shop (each tab: Shop, Crates, Locker), a crate's page and its opening, Settings, Profile, Ladder, Friends, and sign-in's views.

**Nothing moved on its own, so nothing in the game changed.** Not findings (one line each, also on the area page):
- the XP EARNED slot's width follows its words ("Counting your XP…", "No XP: …") in its centered column; nothing beside it moves;
- the profile's coin line re-centers as its number loads, in a box that keeps its size;
- the tower room's walking keys are sized (44 → 27 px) while the black fade still covers them (checked: the fade is on top, opacity 1);
- the dock's figures settle 6 px on a computer under the floor's loading curtain; a tapped card or tab changing is the player's press.

Not swept: the 50 v 50's podium after a full game (a full game ran past 9 minutes here; its resigned and removed ends were swept),
a tower run's end (three lost floors; it is the same end screen as a floor's), and the tower at 900 × 700 (the sweep's tap on the
tower missed there; the same end screen was swept at that size through Boss alone). The board keeper isn't built.

`docs/areas/screen-containers.md`: the new screens on the map. Decision note: `docs/decisions/2026-12-12-shift-audit-3.md`.

## Player-visible changes
None. No key-sizes sheet: no screen changed. Stills of every end screen at the key sizes: branch `stills/shift-audit-3`.

## Changed checks
None (no test added, changed or removed; no guard of `docs/rules/eric.md` touched).

## Lane
Light (docs only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrayKrysid8s71Xnft
