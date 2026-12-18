# Brief: the Holiday Dungeon (Eric, Dec 17, 2026)

HunChess's first dungeon: a Christmas-themed place you enter from Chess Town, walk through, and fight your way to Santa. It's
temporary (60 days), and it's the first of many theme dungeons, so build it as a **reusable dungeon kit** with this one's
content on top. Eric's own words are quoted where they set something.

## Who you are working with

- You're a builder working alongside the **HunChess director** (the Claude Code session Eric uses for the whole app). Eric
  pastes this brief; the director reviews your plan and your PRs and merges them. Don't merge anything yourself.
- Read first, and follow: `CLAUDE.md` (it's the house rules, all of it applies to you), `buildspec.md`, `.claude/LESSONS.md`,
  `docs/rules/eric.md` (Eric's standing rules and the tests that guard them: never edit a guard test without Eric's OK), and
  `docs/rules/writing.md` before writing any text a player reads. American English everywhere.
- Area pages to read before touching each area (`docs/areas/`): `town-square.md` and `world-engine.md` (the town and its 3D
  engine), `battle-tower.md` (the closest thing we have: a solo climb of Maia matches with the God King, saved on the server,
  rooms you walk into), `bosses.md` and `god-king.md` (bosses, the God King's assists), `board.md`, `events.md`,
  `screen-containers.md`. The Battle Tower's design note (`docs/decisions/2026-11-18-battle-tower-design.md`) is a good model.
- Every tunable goes in `packages/core/src/settings.ts`. "Simple beats flashy": least code, least lag on a phone, fewest ways to
  break; reuse what already works (the tower's rooms and runner, the town's engine, existing bosses' art kits, the search puzzle).
- Every screen change is checked at every key size (`node scripts/key-sizes.mjs`, see CLAUDE.md). Frame rate matters: measure it
  (`npx playwright test --grep @perf --project phone`) whenever you change the drawing or the frame loop.
- Branches: `claude/dungeon-<topic>`, one PR per step (draft), merge commits only. Commit messages end with a `Claude-Session:` line
  (no `Co-Authored-By` naming a model). No secrets in the repo, ever (it's public). Never touch Cloudflare settings, never add a
  paid service: those are Eric's.

## Step 0: the plan first (one PR, docs only)

Before any code, read the code and write `docs/decisions/2026-12-17-holiday-dungeon-plan.md`: how you'll build each part below,
which existing code you'll reuse (name the files), the order of PRs, what's in settings, and every open call with your
recommendation. Push it as a draft PR and stop: the director reviews it (and sends Eric anything only Eric can decide). Then build.

## 1. The entrance in Chess Town

- It's the stone gateway on the **left (west) side of Chess Town**, with the gold crown crest over its arch (Eric's screenshot; the
  wall and its crest gateway are drawn in `packages/app/src/town/wall.ts`). It becomes functional: the way into the dungeon.
- Dress it for Christmas: candy canes, and **a wreath in place of the crown** on the crest. A soft glow so it pops, ideally
  **Christmas lights** strung around it. Eric: "make sure do not do this if it's going to make our frames slow": baked art and a
  few cheap blinking frames or tinted sprites, no real-time lights. Measure the town's frames before and after.
- A spotlight-style landmark: Eric wants it findable, shining a bit off to the left of where the Colosseum is. Put it on the
  minimap too.
- Walk up to it: a card with its name ("Holiday Dungeon" or your better name: say it in the plan), and **time left**: a small clock
  icon and "N days left". It's open for **60 days** from launch, then closes and the gateway goes back to normal (a `from`/`until`
  in settings, like `SNOW`).

## 2. The dungeon itself

- A new place to load, **about the size of Chess Town's layout**, on the same chess-tile grid the town uses, Christmas themed,
  with snow.
- **A winding path**, Pokémon style: left, up, right a little, up again. Each stretch is at most about 6 to 8 tiles. Trees and other
  Christmas things (presents, candy canes, snowbanks, fences) line it, so you can't leave the path.
- **Moving.** Eric is torn between free walking (like the town) and a dice idea: roll a die whose faces are chess pieces, then
  move like that piece. His worry: "I don't know how to make it fun. Otherwise you're just rolling." **Build free walking first** (it
  reuses the town's movement and is the least that can break). In the plan, sketch the dice mode as a later option, with the
  director's suggested hook to make it a choice and not a slot machine:
  - You roll two dice and pick one.
  - Some tiles matter: a present (a bonus for your next match, e.g. +30 s on the clock or one God King assist charge), an ice
    patch (slides you), or a candy-cane trap (back two tiles).
  - Minions' sight lines are tiles to steer around or through.
  - Never a paid reroll (Eric: no paid feature for more rolls).

  Eric (Dec 17): "I like your vision. We'll have to look at that later because we could actually make some fun with it." So
  walking ships first; keep the movement code open to a dice mode later (moves as a list of reachable tiles, not hard-wired to walking).
- **Minions** stand on the path: small cute sprites at the level of our bosses' little helper versions (a gingerbread man,
  a little snowman, a little reindeer: your designs, Christmas cute). Trainer-style encounters: when you walk into a minion's line
  of sight you freeze on that tile, a "!" pops over it, it walks up to you and says one line (holiday themed, a cheesy chess pun
  now and then; follow `docs/rules/writing.md`), and the match starts.
- **The snow wall puzzle.** Once along the path, a table with a board stands in front of a big wall of snow. Walk up to the table:
  a chess puzzle at medium difficulty (reuse our puzzle code). Trying to pass the wall before solving it: a line like "This snow is
  packed too thick to get through." Solve it and the snow wall collapses so you can pass.
- **Santa's entrance** at the path's end: a thud, then bigger thuds. Two huge Christmas trees whose tops you can't see. Snow starts
  to fall with each thud, a shadow on the ground grows, and Santa drops down from the tree and lands, shaking the ground.

## 3. The matches: eight in all

All solo against Maia, with the God King assisting you as in a boss battle, **10 minutes on your clock** for each (the two-board
rounds share one 10-minute clock: part 4). Ratings start at Maia's lowest (600) and climb. Eric's order, with the director's
numbers to fill the gaps (all in settings, so Eric can tune them):

| # | Who | Strength |
|---|---|---|
| 1 | a minion | 600 |
| 2 | a minion | 700 |
| 3 | **two minions at once** (two boards) | 900 each |
| 4 | **Ginger** (our existing boss, the halfway point, with his powers) | 1000 |
| 5 | a minion | 1200 |
| 6 | **two minions at once** | 1200 each |
| 7 | the last minion | 1600 (the most a solo minion gets) |
| 8 | **Santa** (the end boss) | Eric gives his powers next; build him as a plain boss for now |

- Lose a match and you can try it again; your progress (which matches you've beaten, the puzzle, where you stand) is saved on
  the server, like the Battle Tower's climb, so a reload or a day away resumes where you were.
- **Staying loaded.** Eric asked: can a match open over the dungeon, with the dungeon still there behind it, or must the dungeon
  reload after every match? The director's recommendation: open the match over the dungeon the way the town already opens its room
  challenges (check how `Town.tsx` and the tower keep the town loaded), and pause the dungeon's drawing while a match is up, so
  nothing reloads and the phone isn't drawing two things. If that turns out risky, reloading the dungeon is acceptable (Eric: "it's
  not gonna be bigger than the town"), as long as you come back on the same tile. Say which in the plan.

### Santa's prize: the Claus Crate (Eric, Dec 17)

Beating Santa gives the **Claus Crate**, at most one per account, ever. The director's helper builds the crate itself (`claude/claus-crate`):
its odds (Santa's Sleigh 10%, a Mythic 20%, a Legendary 70%) and a server function `grantClausCrate(account, matchId)` that grants it once.
Your part is the match: Eric, "make sure that those matches should probably get run on our server ... just so we can verify no cheating
... we can worry about the costs later." So **Santa's match is refereed by the server**, not the device's word: the server holds the seed,
checks every move under his rules, chooses Santa's moves itself, and runs the fair-play check on your moves (`packages/anticheat`) before it
calls `grantClausCrate`. A flagged win holds the crate for review. Plan this in the Santa PRs (full lane), and say how Santa's moves are chosen on
the server at his strength (the engine server, `docs/areas/engine.md`).

## 4. The two-board match (rounds 3 and 6): its own PR, can run in parallel

A new kind of match: **you play two minions at once, on two boards**. Eric suggests a second session builds this alongside the
dungeon; it can, because it's independent (the dungeon only needs a "start a two-board match" call). Reuse what exists: the
Battle Tower's several-bosses runner (`settings.bossIds`), and the boss battle's board and God King code.

- **Layout.** No second pawn of yours, just two boards. Both boards stacked vertically, phone and computer alike: take the height
  a normal board has on that screen and split it between two boards. On wide screens they're narrower than the space; that's fine.
  Check every key size: both boards fully visible, nothing scrolls, taps land on the right board.
- **The clock.** One 10-minute clock for you, shared by both games. Decide (and write down) when it runs: the director's suggestion
  is that it runs whenever at least one board is waiting for your move.
- **The God King** still assists. Tap him and pick his move as usual; in a two-board match he then asks which board: both boards glow
  softly, you tap one, and his move is played on that board.
- **Winning and losing.** Your call in the plan; the director's suggestion is that you win the round by winning both games, and
  losing either game loses the round. A draw on one board counts as a loss.

## 5. Santa

- A new boss built just for this dungeon. Design him fully, at our existing bosses' level: sprite, portrait, animation pack,
  sound pack, the entrance above, his match intro, victory and defeat moments. See `docs/areas/bosses.md` and an existing
  boss's files as the model.
- Eric is sending how Santa plays piece by piece; each piece is added below as it comes. Build what's here, and until a power is
  described he plays without it, so the dungeon works end to end.

### Santa's powers (Eric's words, as he sends them)

**1. The missing piece (at the start of the game; Eric, Dec 17).** One of Santa's own pawns, chosen at random, is missing from his
side when the game starts. He says something like "Oh, where's that missing piece?", swings the big bag slung over his shoulder
around in front of him, reaches in and pulls out a piece at random, a knight or a bishop, and throws it onto the board at a
random square ("Just make it randomly, it'll be funnier that way"). Then he says one of a few lines, such as "Yep, that looks
right.", "Yep, seems legit to me." or "Oh, I don't have time to fix that. I've got Christmas to take care of."
- The square is random among the empty squares. The director's call on the one limit it needs: never a square where the new piece
  gives check to your king, so the game starts in a legal, fair position. Write any other limit you need in the plan.
- The bag is part of his sprite: slung over his shoulder, with an animation for bringing it around, reaching in, and throwing.

**2. Naughty and nice (all game; Eric, Dec 17).** Two of Santa's pawns are marked: his **naughty pawn wears a black Santa cap**
and his **nice pawn wears a red Santa hat**, each with a little face drawn on (the naughty one looks a bit evil). Eric: "we
always maintain that the chessboard doesn't really get manipulated too much", so the hats sit on the pieces, and the board stays as it is.
- **The rule:** you can't capture his nice pawn while his naughty pawn is still on the board. Try it and the move doesn't happen,
  and someone says a line that hints at the way through (Santa gloating, or your God King explaining: "Naughty first, then nice."
  in a cleverer wording).
- **His brain:** he actively defends his naughty pawn and plays his nice pawn aggressively, since you can't touch it. You have to
  hunt the naughty pawn down quickly before the nice one wreaks havoc. Build it with the boss brain we already use (Maia with a
  boss's own preferences, as other bosses do) and the board layer's rule marks for the capture ban
  (`packages/chess/src/board-layer.ts`, "always a legal move"). Say in the plan how the brain weighs defending and pushing.
- The director's calls (change them in the plan if they don't work):
  - The two hatted pawns are picked at random from his pawns, never the one the missing-piece power took.
  - A pawn's hat comes off when it promotes, so a promoted nice pawn can be captured like any piece.
  - If the naughty pawn promotes, it counts as gone, so the nice pawn can be captured.

**Ultimate: The Ultimate Sleigh Ride (Eric, Dec 17).** When his meter fills, the banner says "The Ultimate Sleigh Ride". A sleigh
comes across the board, Santa jumps on, and rides past his pieces. Two of his pawns, picked at random, hop on, and then one other
piece (any, the queen included). He rides them into **better, more aggressive squares in your half**, drops them there, and then
plays his turn as usual.
- **The limit, and the fun of it** (Eric: "these calculations that make it fun"): the new position must give him a small edge over
  where he was, never a crushing one. Pick the drop squares with the engine: among the legal placements, choose one whose
  evaluation for him rises by a modest, set amount, and that leaves no forced mate or decisive loss against you. Every number
  goes in settings: the edge's band, in centipawns, is the main one Eric will tune.
- Use the engine on the player's device, as solo bosses already do (CLAUDE.md's computing priorities), with a time budget, so
  the ride never stalls the game.
- The drops are legal: no pawn on the first or last rank, and no piece giving check to your king when it lands.

## What done looks like

- The plan PR, then a short series of PRs (the director suggests: the dungeon kit and map; minions and encounters; the
  two-board match; the entrance in town; the puzzle and snow wall; Santa). Each PR is green on CI (`check` and the e2e run)
  and has its own e2e checks, with key-size sheets for every screen it changes.
- New areas get a page in `docs/areas/` and their paths in `e2e/areas.json`.
- Frame rate in the town is the same as before; the dungeon holds the town's frame budget on a phone.
