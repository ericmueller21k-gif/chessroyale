# The kill switches' test server starts again when a port is taken

**What changed.** `e2e/kill-switches.spec.ts` starts a server of its own. On #1701's run (shard 14, Dec 23) that server stopped at once with
"bind(): Address already in use", and the test passed on its retry. A start that ends with that message is now made again, twice at most,
within the same 120 s. No test has begun by then, so no check of the game is retried.

**What players see:** nothing. Only this test file and a decision note.

**Tried** with a stand-in for `npx`:
- one failed start: passes now, failed on the old code;
- another reason: fails on the first start, with the log's end;
- a port taken every time: fails after three starts.

**Changed checks:** none. Both tests check what they did. The setup's one failure is split: "port taken" → started again; any other reason →
fails at once, as before. No `eric.md` guard.

**Not known:** which port was taken; the runtime doesn't say.

Lane: light.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
