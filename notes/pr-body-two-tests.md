# Three of main's failing tests: a won board kept as it ended, sharp name tags on 1x screens, and Back on the dungeon walk

Three tests failed on main or on PRs that hadn't touched them. Two were the app's fault, one the test's.

**What players see**
- Two-board match: after a reload, a board you've won shows at once as you won it. Before, its last move was scored again on every reload, and the board was one move short meanwhile. No win was lost.
- Chess Town on a 1x screen: name tags stay sharp at every distance. Some were made at 9 px and drawn at 8.5, which dimmed the words. As you walk, a tag now grows a pixel at a time. Phones are unchanged.

**Causes**
- `two-boards.spec.ts:431`: a won board stayed kept as "your last move still being scored". It's now kept as it ended (`soloBoard`, `SoloMatch.resume`).
- `town-tags.spec.ts:86`: a tag's picture was made at a rounded size and drawn at the exact one. Both use the rounded size now (`engine3d.ts` `labels`). CI kept no trace of the failure; a tag drawn at 8.5 px gives its exact 0.5% white.
- `dungeon-save.spec.ts:510` (red on main 6b1dd7c0): a race in the test. On a slow runner the walk was over before the tap on Back, so the kept game's question took the tap.

**Changed checks (old → new)**
- `dungeon-save.spec.ts:510`: a real tap on Back after the tile's tap → Back pressed by the page as the tile's tap ends, plus a check that you were still walking and nothing covered Back.
- `two-boards.spec.ts:431`: same checks, plus the won board's pieces and its side at the foot match after each reload.
- New: `town-desktop.spec.ts`, every name tag is drawn at a whole size; `solo-resume.test.ts`, a won board is whole at once after a reload and never scored again.
- No check removed, no wait or number loosened, no guard test edited.

**Tests**
- two-boards:431: 6 of 8 failed before, 20 of 20 pass now. dungeon-save:510 (CPU slowed 40 times): 8 of 8 failed before, 24 of 24 pass now. town-tags:86: 20 of 20.
- Typecheck, the unit tests of the solo, two-board and tag files, and the town's key-sizes sheet in all eight sizes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
