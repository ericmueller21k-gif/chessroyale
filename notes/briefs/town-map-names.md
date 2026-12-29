# Names on the big town map (Eric, Dec 29: "1, 2, 3, and 4 are fine", with picture 3). RUNNING (Dec 29, 16:05Z)

Read first: `rules-common.md`, `docs/rules/eric.md` (the town), `docs/areas/town-square.md`. **What he approved:** `notes/briefs/pics/todo-map-names-phone.jpg`.
Each face or door on the big map (`town/TownMap.tsx`) gets its name on a small dark plate under it. Two words may take two lines. No plate covers a face or another
plate, or passes the map's edge, at every key size, in six languages (characters' names stay English). A boss not open to players shows no name to them. The small
map in the corner stays as it is. The map keeps its size and taps land as before.

**Sizes:** only the 8 `KEY_SIZES` are built and checked (Eric, Dec 29). Never design or fix for a size in between.
**Keep it small:** light lane, about an hour. One focused check added to an existing town spec, not a new spec file. Don't run whole suites here: CI does that.

**Hand-off:** branch `claude/town-map-names`; key-size sheet light and dark (stills on `stills/town-map-names`); decision note; PR body on claude/director-notes; the full sha to me.
