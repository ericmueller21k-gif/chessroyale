# Brief: boards move to the locker, tradable boards, and the Christmas board (Dec 19)

Eric, Dec 19: "I also want to make it so chessboards are tradable. ... your ranked ones are non-tradable ... build a Christmas, like a red
and green, with possibly even tiny lights, like your typical tiny Christmas tree lights, sort of like around it as like an edged border.
... there's a small chance from the same crate that you can actually open up the chessboard as one of the items. Like we'll just call it
a 5% chance. So I know the other stuff will have to shift ... remove it from the settings and put it in your locker as one of the
clickable things that says ... boards. And then always in there is like your default 3 that are like non-tradable, and then again any
that you buy that are like ranked rewards are non-tradable. But like this Santa one would be an example of a tradable one."

## The job (Opus, effort xhigh: odds, the locker, trades; runs alone)
Read first: CLAUDE.md, docs/rules/writing.md, docs/rules/eric.md, .claude/LESSONS.md, docs/areas/shop.md (boards, crates, the locker,
friend trades), docs/areas/board.md, docs/decisions/2026-12-17-claus-crate.md, core `boards.ts`, `crates.ts`, `trades.ts`, and the
item-builder agent's checklist (.claude/agents/item-builder.md). Run `node scripts/impact.mjs` on the files you plan to change.
1. **Boards in the locker.** Settings' board list goes. The locker gets a **Boards** tab with the same picker (tap to use): always the
   free three (Classic, Green, Classic Gold), plus every board you own. Settings' board section is removed. Nothing hidden: a board you
   can't use yet shows greyed with why. Check every key size.
2. **Tradability per board.** The free three and the board keeper's boards (bought rank and basic boards) never trade, through the same
   `neverTrades` helper and its "Not tradeable" line. A crate board can trade.
3. **The Christmas board** (a new crate item, slot "board"). Red and green squares with a border of tiny Christmas-tree lights around
   the edge, in the frame just outside the squares (`boardFrame`). The board keeps its size, and nothing moves. Lights may twinkle only
   if it costs nothing on a phone (no frame-loop work; CSS only). Show Eric a still of it on the real board, phone and computer.
4. **The crate.** "The same crate" is the Claus Crate (`claus-1`, Santa's prize, one per account). Add the board at 5%: Santa's Sleigh
   10, the Christmas Board 5, a Mythic 20, a Legendary 65 (the director's call: the 5 comes out of the Legendary). `TRADES.lockedCrates`
   keeps the Claus Crate's other items untradable (the farm reason in its decision note); the Christmas Board is the one exception,
   because Eric asked for it. Say in the decision note that a farm of accounts could pool these boards, and how the trade holds limit it.

## Rules
- Full lane: odds and trades. The director adds `full-e2e`, an independent review and delta re-reviews.
- The decision note is `docs/decisions/2026-12-19-boards-in-the-locker.md`, under 250 words, with Eric's words, the calls and the odds.
  Update `docs/areas/shop.md` and `docs/areas/board.md`.
- Push at each real step on branch `claude/boards-locker`. Put the stills on `claude/boards-locker-stills`. Don't open a PR.
- Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: what changed, the stills, the key-size sheets, the
  checks changed (old → new), and a PR body file outside `docs/`.
- Commit messages end only with the `Claude-Session:` line. Never force-push. Never print env vars or read auth files.
- Wait with one foreground `timeout 590 bash -c 'until ...; do sleep 30; done'`.
- Write in American English. Aim for about two hours.
