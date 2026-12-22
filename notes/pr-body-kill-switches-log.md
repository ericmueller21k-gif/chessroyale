When the kill switches' own test server doesn't start, the error now carries the end of its log. Test only.

**Why:** on main's run for 01b1e403 the server on port 8789 stopped within seconds, and the test passed on its second try, which turns main red. Its log was deleted with its storage, so the reason is unknown. With this, the next failed start names it and can be fixed at its cause. It adds no retry and no longer wait.

**Checked:** with a wrong flag, the error shows "it stopped with code 1" and the log's end. Without it, the test passes.

**Player-visible changes:** none.

**Changed checks, old → new:** none; the same conditions fail, with a longer message.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
