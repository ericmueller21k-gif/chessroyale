# Test: the tower party's list is looked at once the test's own ratings are drawn

`tower-party.spec.ts:86` passed only on its retry on #1795's run (which touches none of this): "resolved to 2 elements". The test puts its own ratings (1942, 1888) into the list and looked for the one flame at once. Until the list is drawn again the two real ratings are there, and when they're the same each has a flame, by design (a shared best).

**Player-visible changes:** none. **Fix:** wait until the top rating reads 1942.

**Changed test checks:** one added (the top rating is "1942"); none changed or removed.

**Tested here:** the test three times on the phone project, no retries; the e2e typecheck.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
