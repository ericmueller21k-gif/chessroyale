**The Battle Tower's tutorial (part 5), behind the switch**

**What changed:** A short tutorial for the Battle Tower: the lobby and the clerk's card, floor 6 played on its real screen (Ginger and Moo & Moon, a Dice Block rolled, a checkmate), its tickets, the seal's shop, then what ends a climb. It runs on the device: no climb, ticket, coin, XP or result is sent or changed. It starts by itself the first time an account that has never climbed walks into the tower, and from the checklist for everyone. Off for players until `TUTORIAL.live`; admins open `/?tutorial=tower`, with `&at=<step>` to start at a step.

**Merge order:** after the kit (`claude/tutorial-kit`, 5035bfacf) and the boss part's 870cde28e, both merged in here. The line about the champion's save goes live after `claude/tower-save`.

**Player-visible now:** nothing. The ticket block on a floor's result has a wider box of its own (for the light; nothing in it moves). The other real screens gained `data-tut` marks only (the tower's bar, item chip, result, tickets, desk and shop, the boss dock's Dice row and moves left), and optional stand-in props on TowerDesk and TowerShop whose defaults are today's behavior.

**New text:** 40 lines, English only (`tutorial/tower/words/en.json`). Translations wait for the English to be settled.

**Lane:** targeted (screens, and one read of `GET /api/tower` at the tower's door once the switch is on).

**Tests:** typecheck of the app and e2e: no errors. Unit: tutorial-tower (4) and tutorial-kit pass. e2e `tutorial-tower.spec.ts`: 5 pass locally (start to end by tapping only the glow on phone and desktop, skipped on both, the door), and battle-tower's "Win this match", which checks nothing shifts through the tickets. CI hasn't run: it starts with this PR.

**Looked at:** four busy moments at all eight key sizes, and ten stills, on `stills/tutorial-tower`.

**Seen, not changed here:** in a 900 px window the tower's item chip covers the floor's number ("Floor 6"), without the kit's Skip strip too.

**Changed checks (old → new):** none of the existing ones by this part. Added: `packages/app/test/tutorial-tower.test.ts`, `e2e/tutorial-tower.spec.ts` (placed in `e2e/areas.json`). The kit's and the boss part's own tests come with their merges.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtzE7VGMLJiMss3Unh
