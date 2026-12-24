# Birdie's fall test waits until he's at rest

`birdie.spec.ts` "Birdie's fall: his cutscene plays as he thinks …" passed only on its retry on the computer (#1764's run 51520464824): "at rest in p_idle", got false.

**What a player sees:** nothing. Only a test changes.

**Cause:** the test checks that Armored Birdie was seen at rest on your turns after his cutscene, but it played your next move the moment it could. If each move came before his action had ended, he was never at rest while the test looked.

**Fix:** your first move after the cutscene waits until he has been seen at rest. If he never rests, the test still fails, on the same check.

**Changed checks (old → new):** none. Every expectation is the same.

**Checked:** 8 of 8 on phone and computer, no retries; typecheck.

**Lane:** light.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
