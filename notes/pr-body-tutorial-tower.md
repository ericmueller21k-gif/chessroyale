**The Battle Tower's tutorial (part 5), behind the switch**

**What changed:** A short tutorial for the Battle Tower: the lobby and the clerk's card, floor 6 played on its real screen (Ginger and Moo & Moon, a Dice Block rolled, a checkmate), its tickets, the seal's shop, then what ends a climb. It is scripted on the device: no climb, ticket, coin, XP or game result is sent or changed. It starts by itself the first time an account that has never climbed walks into the tower, and from the checklist for everyone. Off for players until `TUTORIAL.live`; admins open `/?tutorial=tower`, with `&at=<step>` to start at a step.

**The real result page changed:** the ticket block on a won floor's result page ("TICKETS EARNED") got a wider box (`tickets.css`), so the tutorial's light fits round it. Nothing in it or around it moved. Please have the layout watch look at that page too.

**Player-visible now:** nothing else. The other real screens gained `data-tut` marks only (the tower's bar, item chip, result, desk and shop, the boss dock's Dice row and moves left), and TowerDesk and TowerShop take optional stand-in props whose defaults are today's behavior.

**Merge order:** after the kit (0c334ac42), the boss part (870cde28e) and the champion's save (#1691, 2c2787975), all merged in here. The tutorial's line about the save is true once #1691 is live.

**New text:** 40 lines, English only (`tutorial/tower/words/en.json`). Translations wait for the English to be settled.

**Lane:** targeted (screens, and one read of `GET /api/tower` at the tower's door once the switch is on).

**Tests, run locally:** typecheck of app, e2e, core, chess and server: no errors. Unit: tutorial-tower, tutorial-kit and last-stand, 55 pass. e2e: `tutorial-tower.spec.ts` and `tutorial-kit.spec.ts`, 33 pass on phone and desktop, among them this part from start to end by tapping only the glow, and his box never on what's lit at every step and key size. battle-tower's "Win this match", which checks nothing shifts through the tickets, passed on phone after the wider box and before the last merges. CI hasn't run: it starts with this PR.

**Looked at:** six moments at all eight key sizes and 1536 x 730, light and dark, eight full-size stills and a phone video: `stills/tutorial-tower`.

**Known, fixed elsewhere:** rolling the Dice Block takes the reading time off the tutorial's clock, and the move list prints it (`solo.ts` `dealAgain`, `MovePanel.tsx`). The boss part's helper has both; they come through main. In a 900 px window the tower's item chip covers the floor's number, tutorial or not: on the layout list.

**Changed checks (old → new):** none of the existing ones by this part. Added: `packages/app/test/tutorial-tower.test.ts`, `e2e/tutorial-tower.spec.ts` (placed in `e2e/areas.json`). The kit's, the boss part's and #1691's own tests come with their merges.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtzE7VGMLJiMss3Unh
