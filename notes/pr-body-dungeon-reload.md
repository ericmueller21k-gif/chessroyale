# The "code won't load" dungeon test waits for the page Boss Battle loads again

Two flaky tests turned main red at 18911aa3 (shard 13): `e2e/dungeon-save.spec.ts`, "you're back in the maze with nothing lost, and the next boss battle is an ordinary one", a win and a loss. Both passed on the retry.

**Cause:** the test, not the game. The browser CI uses keeps a file that failed to load, so START in Boss Battle loads the page again, as it should. `endBattle` asks the page what phase the match is in, and when it asked just as the page went, Playwright threw "Execution context was destroyed".

**Fix:** after START the test waits for the battle with `waitForFunction`, which lives through a page load. Only then does it end the battle.

**Player-visible:** nothing. **Changed checks:** none changed or removed; one wait added in one test (it runs twice, a win and a loss).

**Checked:** typecheck; both tests eight times each on the phone project, no retries: 16 passed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
