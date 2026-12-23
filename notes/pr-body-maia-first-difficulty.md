# The late model's browser test starts at Very easy again

Main's run on bb8cc94ea failed `e2e/maia.spec.ts:348` on the phone: "Expected 600, received 1600".

**Why.** Two merges met. #1710 made every browser test start at Medium. #1707, merged right after it, brought a test about the first difficulty a new player gets, Very easy. Each was green on its own. The game is right; only the test's start was wrong.

**The fix.** That one test sets `firstDifficulty: true`, the switch #1710 made for tests like it.

**Player-visible changes.** None.

**Checks changed.** None: the test's body is only indented. It now sits in a `describe` named "a first battle, at Very easy".

**Runs, phone, on this commit's game**

| Test | Result |
| --- | --- |
| before | 0 of 1, the same error as on main |
| with the fix | 5 of 5 |

The online twin of this test passes on a computer without a change (1 of 1).

Lane: targeted, one test file.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
