# Birdie's fall test reads his figure where it shows

Main went red at dc0e9fe4 (#1639): `e2e/birdie.spec.ts:417` on the computer, twice.

**Cause:** #1639 mounts only the boss figure that shows (a phone's bar, or a computer's side of the board), so the hidden one stops animating.
This test read the phone's figure on a computer too, and found nothing. The game itself is right. #1639's own run didn't include this
spec: `e2e/areas.json` didn't list it for the figure's file.

**Changes** (tests and docs only, nothing a player sees)
- `birdie.spec.ts` reads the figure that shows, on both.
- `e2e/areas.json`: a change to the boss's figure also runs Alfil's, Birdie's, Hopper's, Moo's, Sawyer's and Timber's specs, which read it.
- The story and its lesson.

**Checks changed** (`birdie.spec.ts`, "Birdie's fall"; not a guard in `docs/rules/eric.md`)
- His figure read from the phone's bar only → from wherever he shows.
- New: his figure is seen at least once before his fall (before, "young Birdie before" passed on a computer with nothing read).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
