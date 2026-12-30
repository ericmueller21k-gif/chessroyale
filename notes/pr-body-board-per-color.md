**A board for White and a board for Black**

**What changed for players:** You can pick one board for when you play White and another for when you play Black, or one for both, in the locker's Boards tab and at the board keeper. Either place can also be Random, which plays one of your boards, the free ones included, and keeps it for the whole game. The picker opens on Both, so changing both is still one tap. Nobody's board changes the day this ships.

**Which board shows:**
- 1 v 1 and its end page, auto chess: your color. Squads: your color on each board, White's on one you watch.
- 50 v 50, two boards, boss battles, raids, the tower: your team's color, on their votes, reveals, end pages and replays too. Cut from a 50 v 50, you keep your team's.
- Classic, where you rotate: the side at the bottom.
- No color of yours: White's (puzzles, a watched 1 v 1, live windows, the Colosseum, tutorials, history, previews).

**Stored data:** no table or column added. Black's board is a second `equipped` row (`board_b`); without one, Black's is White's. The export and deletion already cover every `equipped` row. New endpoint `POST /api/shop/board`; the server checks you own the board for each place. An app from before keeps working: its two endpoints set both, and it still reads `board`. A board traded, returned or deleted leaves both places.

**Lane:** full. Independently reviewed, with its delta.

**Stills:** `stills/board-per-color` (35126d85): the locker and the keeper's card at every key size, light and dark, the five languages at 360 px, and a long board name in German and Russian.

**Changed checks (old → new):**
- `board-colors.spec.ts`: the Boards tab lists Classic, Green, Classic Gold → Random first, then those (four lists, and the "Not tradeable" ones). The free three in one row → Random, Classic and Green in one row. The keeper's 15 rows are now counted as rows with a board, as Random is a row too.
- `board-pick.test.ts`, `shop-answers.test.ts`: `boardOn()` → `boardsOn()`, both places compared.
- `account-hunt-lib.ts`: its "equipped but not owned" check now allows `random` and `none` in the board rows, and the hunt calls the new endpoint.
- `permissions-table.ts`: a row for the new endpoint. No check guarding a rule in `eric.md` changed.
- Added: `board-places.test.ts`, cases in `board-pick.test.ts` (the next page's first paint, Random from another device), `board-buy.test.ts` and `trades.test.ts`, two browser tests (the picker; a 1 v 1 by color, with Random through three reloads and the end page), and the Boards tab in the language guard.

**Tests:** typecheck passes. The unit tests of what changed pass. In the browser, `board-colors` passes on phone and computer; `back-into-match`, the traded crate board and the Boards tab in every language pass on the phone. The rest of the languages specs and the full suite haven't run.

**Random:** the device keeps the board drawn for its last few games, so one you win mid-game changes nothing until the next game. If you trade away the one being shown, another is drawn. Random is saved on the account, so any device can turn it off.

**Focus mode's 1 v 1** plays the same boards (a new two-player test; the spec's log of boards drawn now leaves out the search page's puzzle; `e2e/areas.json`: "Ranked 1 v 1" runs `board-colors.spec.ts` too).

**Main merged in (#1903, the admin sweep):** seeing the game as a player hides an admin's own copies in both places too.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRw12JBPq2ZKqEDuCM9
