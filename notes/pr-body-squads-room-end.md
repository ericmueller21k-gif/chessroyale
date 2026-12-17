Title: Squads: the waiting room keeps its size, the end page's buttons in reach, coach marks never over your turn

Fixes items 5, 8, 9, 14 and 15 of the Dec 17 Squads playtest (`claude/playtest-squads-stills`, stills/REPORT.md).

**What changed for players**
- **Waiting room (5):** the seats and the squads now share one box that keeps the larger size from the start, so Exit and "Keep me in the queue" no longer move when the squads form. Measured on the real queue at all 8 key sizes, they moved 0 px. Before, they moved +125 to +131 px on phones, the tablet and 900 × 700, −139 px on the laptop and −245 px on the desktop. On a computer the squads span the column, four across (478 px at 1366, up from about 324), so "Knights" and "Bishops" are no longer cut. Before the squads form, the 32 seats sit centered in that box.
- **End page (8):** Play again and Home now sit right under your rewards, above the table of every squad, the tokens and the bracket. This follows the 50 v 50, whose Play again sits above its table. They are on screen without scrolling at every key size: at 506–602 px of 640 on the small phone and 567–665 px on the others. Before, they were at about 1300 px.
- **Coach marks (9):** they still show from the round's intro. While you have a move to make, on any board, they step aside, then come back at the same tip once the move is made. The round's clock can't wait for the tips, so the tips wait instead.
- **Standings sheet (14):** Escape now closes it, as it already did for the gear's list and the party sheet.
- **You resigned (15):** the record line and "It counts as a loss." keep their space from the first frame. In a real lobby at 1366 × 768, the buttons used to move from 404 to 420 px. They now stay at 420.

No new text for players.

**Checks (none of them guards a rule in eric.md)**
- `e2e/squads-play.spec.ts`, "the party…" (phone): added a check that the waiting room's box and Exit (or Cancel) are at the same place and size before and after the squads form.
- `e2e/squads-three-boards.spec.ts`, "the coach marks…": the old version clicked through all three tips and never checked them during your turn. The new version checks that no tip is on screen at your turn, and that after your move the tips come back at the same one. The "never again" lobby now makes its move first, so its "no tips" check isn't true for no reason.
- Both pass locally (phone).

**Lane:** targeted: the Squads screens and the shared stylesheet; CI runs the Squads specs and the stylesheet's specs. Stills: `claude/squads-room-end-stills` (128258f36), before and after for the waiting room at every key size, the end page at every key size (light, plus dark after) and "You resigned".
Decision: `docs/decisions/2026-12-17-squads-room-end.md`.
