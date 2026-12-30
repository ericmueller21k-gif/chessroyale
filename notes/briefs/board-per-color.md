# A board for White and a board for Black

Read `rules-common.md`, CLAUDE.md, `docs/areas/shop.md`, `accounts.md`, `board.md`; decisions 2026-12-12-town-shop-boards, 12-19-boards-in-the-locker, 12-21-board-pick-wins, 12-21-board-trade-equipped.
Branch `claude/board-per-color`, from main.

Eric (Dec 30): "Allow for players to select a default board for W and B, and then can also set ? For either or both which randomly does a board they own."

- **Two places instead of one:** the board you play on as White and the board you play on as Black. Each holds a board you own, or **"?"**: a random one of the boards you own, a new one each game.
- **In every mode** where you have a color: 1 v 1, boss battles, the tower, 50 v 50, Squads (each board by your color on it), and so on. Where there's no color of yours (puzzles, watching, a replay from nobody's side,
  previews), White's board. List every place a board is drawn and say which rule it follows.
- **"?" is chosen once per game** and stays for that whole game: a reload, a dropped connection, the end page and going through the moves show the same one. Take it from the game's own id rather than storing it. Every board
  you own is as likely as another, the free ones included. No flash of another board while the game or the account loads.
- **Today's board becomes both.** Nobody's look changes on the day it ships. An old app version still open must keep working with the new server, and the reverse.
- A board that's traded away, sold, or never owned: that place falls back exactly as today's one does. The server checks ownership for each.
- **The picker:** wherever boards are picked today (locker, the board keeper's shop, Settings if it's there). White and Black as two clear places, each a small board; tap one, then a board, or "?". Nothing hidden behind another tap, nothing moving,
  and picking for both must stay easy (the common wish). Reuse the locker's own parts. "Random" in words for a screen reader, not "?" alone.
- Stored data changes, so this is the **full lane**: a migration that adds only, tests for old and new clients, the export and deletion of an account's data, and an independent review after you. Keep it small.
- All 8 key sizes, light and dark, five translations for each new word. Focus mode (`claude/focus-mode`) is being built beside you: keep out of the 1 v 1 screen's layout.

**Early look:** when the picker stands, push stills to `stills/board-per-color` (locker on a phone 390x844 and the whole page at 1366x768, with White and Black different and with "?") and message me; Eric sees them before
it goes live. Carry on meanwhile.
**Deliver:** key-sizes sheets, tests (a game as White, one as Black, "?" through a reload, a traded board, an old client), area pages, decision note, PR body `notes/pr-body-board-per-color.md`, a message with the sha.
