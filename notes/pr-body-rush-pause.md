The bug hunter found two small faults on Rush's tap version (#1973).

**Lane:** targeted (the battle's logic, 57 lines with tests).

- **A tap after the last point does nothing.** In the 0.9 seconds before the end card, a tap still emptied the bar and left a piece on the arrow. `Runner.ask()` now refuses it, with no shake and no sound.
- **A phone turned sideways pauses the battle.** It ran on under "Turn your phone upright to play". It now pauses as it does when the page is hidden, with the same Resume and count. The battle looks at the cover itself, so a sideways tablet never pauses.

**Checks changed:** none. New: `rush-feel.test.ts` "after the last point, it's refused and takes nothing"; `e2e/rush.spec.ts` "a phone turned sideways, with the page covered, pauses the battle; a tablet's own sideways layout doesn't".

**Checked:** typecheck of `app` and `e2e`, the Rush unit tests of `app`, `chess` and `sim` (124 passed), `e2e/rush.spec.ts` and `rush-hands` (29 passed, 3 skipped for the other device type).

**Not checked:** a real phone being turned. The test changes the window's size.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
