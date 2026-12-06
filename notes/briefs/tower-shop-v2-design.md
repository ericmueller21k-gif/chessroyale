# Tower shop v2: a rotating shop of about 20 items (design and math first, then mockup) — Dec 6

Model Opus, effort **high** (design and economy math; no code yet). Read: `docs/areas/battle-tower.md` ("Tickets and the seal's
shop"), `TOWER_SHOP` in `packages/core/src/settings.ts`, core `tower-shop.ts`, `docs/areas/god-king.md` (charges, his menu),
`docs/areas/fairplay.md` ("Recording", "The boss results guard"), notes/briefs/tower-shop-design.md (v1), and what tower shop step 2
(branch `claude/tower-shop-pieces`) built: Extra Pawn, Reinforcement Bishop, Comeback Knight. `docs/rules/writing.md` for every line a
player reads.

## Eric, Dec 6 (his words, trimmed)
- "about 20 different things ... different strengths, different costs, and different odds that they actually show up in the shop, and it
  scales." A rotating shop.
- "we should add one for every piece, even the queen, but ... the queen piece rarely comes up in the shop". The pawn comes up often, the
  rook less, the queen rarely.
- "Cleansing is kind of just like a staple piece ... usually comes up."
- "1 refresh is free every time you go to the shop. We don't even need to make it cost tickets." You can buy an item, refresh, and see 3 new ones.
- "you can hold up to 3 ... items at a time", but "you can hold up to 1" engine lines.
- **Engine lines** (or a better name): a power-up shown through the God King's menu. Tap him, pick it, and see "the 3 best lines" at that
  moment. The move played after it "shouldn't count towards the anti-cheat", and only that move. At most 3 such moves come from power-ups in a
  game; "if it ever gets sent more than 3 times in a single game" the server ignores the rest. Never a switch that turns fair play off.
- The God King: "tapping on him should enable the entire menu ... we can just make his menu expandable more" (his play move and strike, then
  every item you hold that's used through him, e.g. Cleanse and engine lines).
- An item that gives a queen, and "it would cost a lot".
- Tickets: no reward for how you win ("winning chess is winning chess", nothing for captures or speed). About 5 a win, maybe a little more
  deeper in the tower, "and then up to like 3 more" for finding the best move after the opening (not the obvious first moves, "like 7 or 8
  moves deep"): +1 each, at most 3 a floor. The result screen says "+5 for your win, +3 for 3 best moves".
- "I'll need to think of a few more God King moves." Propose a few simple ones he can pick from.

## Facts to build on (checked Dec 6)
- The God King already has 3 charges on every tower floor (`kingChargesMax`; the runner starts a boss battle with all 3). Each is
  "play this move" (the engine's best, played for you) or "strike". His played move isn't the player's, so fair play never counts it.
- With engine lines held at 1, a floor has at most 4 engine-helped moves (3 of his, 1 lines), never 6.
- Today: 3 tickets a won floor on floors 1 to 10, +1 every 10 floors; 6 items, 3 shown, carry 1, prices 10 to 45; the counter changes when you
  clear a floor; tickets on a solo floor are the device's word, which is fine while they only buy tower help.
- Fair play: online turns a boss power touches already don't count (`powerTurn`). The boss results guard weighs Boss alone and tower wins
  against the player's online strength, so a floor won with help must be recorded as helped.

## What to deliver (no code; push to claude/director-notes)
1. `notes/designs/tower-shop-v2.md`:
   - **The item list (about 20).** For each: name, what it does in one plain line, how strong it is (in pawns of advantage, or floors of
     difference, measured or estimated), its price, its weight in the shop (how often it shows), its unlock floor, any per-climb limit, and
     whether it's used at the floor's start, by itself, or through the God King. Include every piece (pawn common, knight and bishop,
     rook less often, queen rare and dear), Cleanse as a staple (high weight, cheap), the current six, engine lines, and new simple ones.
     Every item must be easy to build on the current runner and safe for the engine (no new search, no rule an engine can't follow).
   - **The economy math:** tickets a floor (the base by depth, plus 0 to 3 best-move tickets), expected tickets over a climb, and what a
     typical player can afford by floor 10, 30, 60 and 99. Show it in a small table, sized so nobody can afford 3 engine-lines a floor.
     Write a short script (scripts/ or notes/tools/) that simulates climbs with the weights and prices, and include its output.
   - **The shop's rules:** 3 shown; weights by rarity; a free refresh once a visit (a "visit": between floors); hold up to 3 items, engine
     lines at most 1; what happens to a held item on a loss. Also how the stock stays the server's (seeded per account and roll, as today)
     and how a refresh is stored (one per roll, not by device).
   - **Engine lines and fair play:** what's shown (the top 3 moves with their lines, at the device's engine strength or the server's?),
     how the next move is marked "helped" on the server (solo: in the floor's log; party: the room), the hard cap of 3 helped moves a game
     whatever is sent, that a helped move never earns a best-move ticket, and that the boss results guard records the helps. Name the
     files that would change and the lane (fair play is the full lane).
   - **Best-move tickets:** define "the best move" so the obvious ones don't count (after move 8, and the best move has to beat the
     second best by a gap, measured on real positions). Say who judges it on a solo floor (the device's engine) and on a party floor
     (the judge), and the cap of 3 a floor.
   - **The God King's menu:** one tap opens it all; how it grows (play move, strike, then your held items used through him); 3 to 5 ideas
     for new God King commands that are simple.
   - **The build in steps** (each its own PR, with its lane and effort), Eric's open questions (few, each with your recommended
     answer), and what changes in what step 2 built.
2. **Mockups** (stills at a phone and a computer size, made from the real app where you can, otherwise HTML at true size): the seal's
   counter with a rare item (the queen) showing and the free refresh button (greyed once used, never hidden); the God King's open menu with
   engine lines; the engine lines view (3 lines on the board); the result screen's "+5 win, +2 best moves" ticket line. Put them in
   `notes/assets/tower-shop-v2/` with a README.

Commit messages end only with `Claude-Session: <your session URL>`. Don't open a PR. Report back with a short summary and the open
questions for Eric. Aim for about 90 minutes.

## Eric, Dec 6: items are used from the God King's menu
"Everything comes from the menu item, which is like when you tap on the king." In the Battle Tower, his menu shows his usual commands,
then the items you carry underneath (if you have any). Engine lines, the Dice Block's Roll, Cleanse and the rest are used there. The
piece items, which land by themselves, show there with when they'll land. The Dice Block (notes/briefs/dice-block.md) is one of the v2
items: fit it into the rarity and price table.

## Eric, Dec 6: teaching "tap your king", and the bosses' reaction lines

**1. The seal's hint, once a run.** "We just need an easy way, but not obnoxious way, to let people know you tap the king to use it."
- After the first item you buy in a run, the seal says one line in his bubble, something like "Tap your king to use it."
- Once a run: a new Battle Tower run gets it again, and it never repeats within a run.
- Nothing else nags: no arrows, no popups.
- The flag lives with the run, on the server, so a reload doesn't repeat it.

**2. The bosses react when you use something.** Every boss shares one set of about 30 to 40 lines ("maybe it's like 30 or 40 total").
When you use an item or a power from the God King's menu, or an item lands, the boss on the board says one line in his usual bubble.
- **Categories:**
  - one of his pieces frozen;
  - one on fire;
  - one stunned;
  - a piece dropped in for you;
  - a general power used;
  - "unfair!";
  - shrugging it off ("You think that's going to help you?").
- **The piece lines are filled in by the piece:** "Another {piece}?", "A measly pawn's not going to save you." Each line names its
  piece word, or works for any piece.
- **The pick:** random within the right category, never the same line twice in a floor. With 2 or 3 bosses on the board, one of them
  says it, the one whose piece was hit when there is one.
- Lines are plain and short, follow `docs/rules/writing.md`, and fit the bubble at 360 px.
- The design drafts all of them for Eric to read before they're built.
