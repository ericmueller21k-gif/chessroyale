# The Storm's test walks your king home before the fire turn

## What changed
Tests only. `e2e/stranger.spec.ts`, "his Storm of Two Worlds on a phone", passed only on its retry in main's run on 62d6b4020 ("a marked piece of yours burnt": false).

**Cause.** Since this morning the test walks your king to e2, where the Stranger's landing throws it. In that battle the storm went ice, fire, ice, and his knight checked the king on e2 just before the one fire turn. Only the king could move, no piece of yours was marked, so nothing could burn. The game did what it should.

**Fix.**
- On the ice turn, when kings may still move, your king goes home to e1.
- The test plays on until both kinds came **and** a marked piece burnt: a storm that begins with fire has a second fire turn.

## Checks changed (old → new)
None. Every expectation is the same; only the test's own moves and when it stops playing changed.

## Tests
The test 16 times locally on the phone project, no retries: 16 passed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
