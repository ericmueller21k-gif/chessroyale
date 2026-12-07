## The Hidden Boss room's players box: four rows, no places

Eric, Dec 6, from his iPhone: the players box in the room's fight had white space under the names, and the 1–4 places aren't needed
because everyone is on the same team.

**Lane:** light (markup and CSS that resize the box's rows; one small sizing function in MiniTower). The impact map says targeted
because MiniTower.tsx and RaceTower.tsx are logic files, so the director decides.

### What changed
- `RaceTower` has a new `room` prop: no Pos column, no 6 px gap before someone who left, and a `row` height its box can set.
  - Used only where `match.hiddenRoom` is true: the phone's Players tab (TowerFit), its full sheet (PanelSheet), the LeaderboardSheet,
    the narrow column beside chat (MiniTower) and a computer's table (App).
- `partyRowFor` (MiniTower.tsx): on a phone the four rows share the box's height under its header.
  - The box size doesn't change. Someone who left keeps their row.
  - The text grows with the row, from 12 to 16 px.
  - A box too short for four 16 px rows shows the rows that fit, as before.
- CSS (`.tower-room`): each table form drops its first column, and the names get the space.
  - The narrow column beside chat (about 70 px, at 1024 × 768 and 900 × 700) shows the names only. A tap opens the full table.
- Docs: `docs/areas/bosses.md` (the phase 2 scoreboard line) and `docs/decisions/2026-12-07-hidden-boss-players-box.md`.

### What players see (his room only; every other mode is unchanged)
- Phone: the Players tab lists all four players and fills its box, with no empty strip and no place numbers. Before, an iPhone 13
  showed three rows and a white band.
- Computer: the same table without the Pos column, so names are cut less.
- Tablet across and small windows: the narrow column lists the four names.

### Checks changed (`e2e/hidden-boss-room.spec.ts`, which guards eric.md:204, the room's rule; the rule itself is untouched)
- **Added** `playersBox()`, run against the man (phase 1) and on the four boards (phase 2), on phone and desktop. It checks four rows,
  no `.t-pos` showing, "Player" as the header's first label, and the box's bottom 0 to 5 px under its last row.
- **Changed** the phase 2 phone check. Old: the Players tab shows "the rows its box fits" (any count above 0). New: exactly 4.

### Tests run
- Typecheck: all packages pass.
- `e2e/hidden-boss-room.spec.ts` "his room" passes on phone and desktop. The whole spec file passes on both, including "put out of his
  room".

### Stills (`notes/assets/recluse-players-box/`)
- `phase1-key-sizes.png`: every key size, against the man.
- `phase2-key-sizes.png`: every key size, the four boards won.
- `phone-phase1-full.png` and `phone-phase2-full.png`: full-screen phone stills for Eric (iPhone 13).

The key-size stills were taken by resizing the live fight page: phone and tablet sizes in the phone project, computer sizes in the
desktop project. The fight can only be reached through the online room flow.

### Seen, not changed
- At 900 × 700 the narrow scoreboard column and chat sit partly past the window's right edge, in both phases. This was the case
  before this change and is outside this box's fix.
