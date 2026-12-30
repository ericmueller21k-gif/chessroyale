# Mythic boards

Read `rules-common.md`, CLAUDE.md, `docs/areas/shop.md` (the board keeper's boards, the winter boards, Santa's Board), `packages/core/src/boards.ts`, decisions 2026-12-12-town-shop-boards and 2026-12-19-boards-in-the-locker.
Branch `claude/mythic-boards`, from main.

Eric (Dec 30): "let's build a few mythic boards for purchase which offer similar cool borders maybe one is a twinkle, one is fire and ice (achieved from beating stranger on floor 30) shows in the shop and how to get it and allows preview there as
well". "Similar" is to Santa's Board and its string of lights.

**Step 1: mock-ups. Then stop and message me; Eric picks before any is built in.**
- **Fire and Ice** (earned, never sold): fire along one half of the border and ice along the other, meeting at the corners. Its colors come from the Stranger's own Frostfire and storm (`characters/`), so it's plainly his.
- **A twinkle:** a night-sky border whose stars twinkle softly at uneven moments, as Santa's lights do.
- **Three more ideas of your own** for sale, each a different kind of border (not one idea in three colors), that go with the game's world. Name each in plain, short words.
- Each board: its two squares, last move, dots, border, and its small moving part. The squares stay calm: a serious player must want to play on it. Light and dark squares at least 1.8:1 apart, both colors of pieces easy to see on both, last move, dots, check and
  arrows readable, and tell them apart color-blind.
- **The border is outside the squares and the board keeps its size.** Its moving part changes only opacity or transform, a few layers at most, still with reduced motion, and costs nothing on an old phone while pieces move (measure one).
- Stills on `stills/mythic-boards`: each in a real mid-game position on a phone (390x844) and the whole computer page (1366x768), in light and dark mode, a close look at a corner and a side, and a GIF or short video of the border moving. One sheet with all five side by side.
- **The shop:** a mock of the board keeper's page with them in it, phone and computer: the Mythic label, the price, and Fire and Ice shown greyed with how to get it ("Beat the Stranger on floor 30 of the Battle Tower"), and **a preview**: a tap shows any board large, with pieces and its moving
  border, owned or not (as a champion's colors can be looked at unowned).
- **Price:** propose one, with today's prices beside it (basic 150, rank 400, a champion 500). Eric decides.

**Step 2, after my yes:** the boards, the keeper's list and preview, the unlock (whoever has already beaten floor 30 has it at once; the server decides from the tower's own record; it can't be bought, sold or traded), the locker, translations, tests, area pages.
Full lane (coins and stored data): a fresh reviewer after you. PR body `notes/pr-body-mythic-boards.md`.
Another helper is making a board for each color (`claude/board-per-color`: locker's Boards tab, `ShopState.board`): in step 2, build on it once it's merged.
