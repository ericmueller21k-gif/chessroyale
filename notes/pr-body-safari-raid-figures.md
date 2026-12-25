Safari: a raid's boss, your pawn and the 1 v 1's end column are the right size on a computer

**The cause.** Inside a CSS `zoom`, Safari hands a registered length (`--len-a`) over times the zoom, so a scale worked out from it was wrong by
the zoom. It wasn't `cqw` itself: a plain `cqw` whose container is inside the zoom is right. Measured on a bare page, then on the real ones.

**What players see (Safari on a computer only; no new text)**
- A boss battle's and a raid's end page: the boss and your pawn at the size other browsers show.
- The 1 v 1's end page in a window over 768 px tall: the RP box and the coin strip too.

| Height in px, Chromium / WebKit before → after | |
|---|---|
| Raid, the Stranger, 900x700 | 213 / 160 → 213 |
| 1366x768 | 235 / 193 → 235 |
| 1536x730 | 223 / 174 → 223 |
| 1886x959 | 295 / 299 → 295 |
| 1920x1080 | 333 / 355 → 333 |
| 1 v 1 at 1920x1080: RP box, coin strip | 110, 89 / 87, 102 → 110, 89 |
| 1 v 1 at 1886x959: RP box, coin strip | 96, 78 / 91, 96 → 96, 78 |

**The fix (CSS only).** A `--len-b: 1px` beside `--len-a` picks up the same factor and cancels it: the figures' row, and the 1 v 1 column's quest
pictures, scoresheet line and coin strip. That column also reads its container's height and the window's in a way the zoom doesn't change.
Chromium: 60 end pages measured before and after, no change. Merged with `claude/layout-fixes-20`, a raid with a Last Stand matches too (232 at 1366).

**Left alone**
- A `cqw` font size inside a zoom is also times the zoom in Safari. Of the scenes, that is an upright iPad only: the boss picker's names (19 px
  for 15 at 1024x1366), a solved puzzle's word and the search board's letters. Each stops at its own cap.
- The boss's bubble has larger words in WebKit where the column is scaled down, and Home is 2 px higher on some raid pages (not traced).

**Checks.** Added to `safari-css.test.ts`: a scale worked out inside a zoom has the zoom cancelled. No check changed or removed.
Ran: packages/app's unit tests (5031 passed, 4 skipped), the typecheck, `boss-result` on phone and computer (9 passed, 2 skipped).
WebKit 2.52.6 (Ubuntu's WebKitGTK), not Safari on a Mac. Tablets there had touch rules matched by width.

**Lane:** light (CSS). Stills: branch `stills/safari-raid-figures` (both key-size sheets, WebKit beside Chromium).
