# Squads: the votes fit every key size (Lock in always on screen)

Fixes from the Dec 17 Squads playtest (stills/REPORT.md on claude/playtest-squads-stills): items 1, 3, 7, 11, 17 and 18.

**What players see**
- Computers and the tablet across, Pairs and the final: the pick list sits over the "Lock in" button, never beside it. Every
  teammate's row is whole, and every Copy can be tapped. Before, the rows got about 100 px and a Copy sat under Lock in. The rule now
  reads the panel's own width (a container query, one column under 480 px), not the screen's. A tablet upright keeps the button beside the list.
- Small phone (360 × 640), the final: the board is 268 px, so Lock in ends at 614 px (about 627 with a Copy row). It ended at 669 px,
  off a screen that can't scroll. On phones the duty card is the panel's first item, so a Stockfish token or the coins line never pushes it down.
- Phones, the final: a name tag on the two files by each edge is held to the board's edge instead of running off the screen.
- Phones, the votes: every card is 102 px, so the squads' strip stays at the same place in each vote. It used to move 17 px.
- Phones: the turn order's rows share their box when all 8 fit (22 px at 390 × 844, 26 at 430 × 932; 17 px where they must scroll,
  as before). The strip's names grow with the chip (9 px at 360, 9.75 at 390, 10.75 at 430), and none are cut.
- Test controls: "Skip votes" is the same tiny ⏩ icon as Next round. Before, its words wrapped onto the replay button. On a phone,
  Cheat lines is the tiny top-line switch in every format (its lines are arrows on the board), so it no longer pushes Pairs' Lock in off a small phone.

**Changed checks (old → new)**
- `e2e/squads-play.spec.ts`, "the final (a test lobby)": added checks at 360 × 640 and 1024 × 768 that Lock in, every Copy and
  every name tag are on screen and tappable, and that no pick row is cut. On main this fails at 360 × 640 (Lock in 623–669) and in the
  computer panel (Copy covered). The title now names this. It's not a guard of docs/rules/eric.md, and no guard was edited.

**Tests run**
- Locally, that test passed on the phone. desktop-board.spec's Squads tests passed: the board at every size, real laptop sizes and
  Eric's column rule. The typecheck is clean.
- Measured every key size before and after (Pairs and the final, a player's view and with test controls, the votes, a Mercenary Relay
  and final).

**Stills:** branch `claude/squads-vote-fit-stills`, commit ddbf728. It has key-size sheets of Pairs and the final, before and after,
and the votes before and after.

**Lane:** targeted (CSS and small markup in the Squads match and vote screens).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv16ENfTL32cwycbPy
