**What changed:** one test, `e2e/signup.spec.ts` "an account from before that shares its name sets its first password…". Nothing in the game.

**Why:** #1896's run passed it only on the retry. The test makes a random name the server's filter lets through, then picked that name with a "2" after it as the second username. That one was never checked: this time it was "Dot8u02j7782", which the filter refuses ("That name isn't allowed. Pick another one."), so the password card never came back. The filter gives the same answer on main; 223 of 40,000 such names are refused (about 1 in 200).

**Changed check (old → new):** the second username is the first with "2" after it → another random name the filter lets through (`plainTag`, as the first). Everything it checks stays the same. No other spec adds to a checked name.

Local: the test passes; e2e typecheck clean. Lane: light (a test only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
