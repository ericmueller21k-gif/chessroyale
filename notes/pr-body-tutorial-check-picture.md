# The 1 v 1 tutorial shows how a move is checked

**What players see:** two new steps in the 1 v 1 tutorial, just before the ten games of the player who cheats. They're on a page of their own with a short moving picture:
- Both players' devices score a move, and our server compares the answers. They agree, so the score counts.
- One device sends a wrong answer. It's thrown out, and our server's own answer counts.

The three lines the narrator says:
- "After a game, both players' devices score the moves, and our server compares the answers."
- "If one device sends a wrong answer, it's thrown out and our server's own answer counts."
- "So no one can change how a move is judged from their own device."

It's CSS, with no video or image file. Each scene plays once, a tap moves on, and with motion off it shows its last moment. The Handbook is unchanged.

**In the tutorial kit:** a step may name what the narrator's box goes `under` on a computer window, left edges in one line (Eric's note on the mockup). Only these two steps use it.

**Changed checks (old → new)**
- `packages/app/test/tutorial-duel.test.ts`, the exact list of words in `en.json`: the steps' lines and `Case.tsx`'s labels → those and `Check.tsx`'s labels.
- The same file, "everything lit or tapped is named on a real screen": `Check.tsx` joins the list of screens it reads.
- `e2e/tutorial-duel.spec.ts`, the steps that must be seen: → also "scored" and "wrong".
- New, in `packages/app/test/tutorial-kit.test.ts`: where a step's `under` puts the box, and that it gives way when there's no room.
- None is named in `docs/rules/eric.md`; none was removed.

**Tests on 9ca7fa168:** typecheck passes. App 5,647 passed, 4 skipped. Core and server 4,839 passed. The tutorial's duel, kit, box and still specs on both projects: 70 passed, 5 skipped, no retries. The boss, crowd, crates and tower specs are left to CI. Both scenes at all 8 key sizes, light and dark: nothing overlaps or leaves the screen, and the smallest letters are 12 px.

Stills: branch `stills/tutorial-anticheat-picture`, `stills/wired-in/`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRveaya9wLp24SSSPGs
