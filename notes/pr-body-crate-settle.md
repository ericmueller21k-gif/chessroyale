# The crate test measures the risen item once it has settled

`crate-banner.spec.ts` "a Transcendent ride as the bonus, its drawing never downloading …" passed only on its retry on two runs today (#1769's
and main's at e94bd1b64): the item was 4.7 and 7.1 px off its picture, and the test wants under 2.

**What a player sees:** nothing. Only a test changes.

**Cause:** the end card shows about 0.1 s before the risen item settles on it, and the test measured once, as soon as the card was there.
Logged frame by frame: 13 px off at the first frame, 2.3 at 66 ms, 0.3 at 132 ms, 0 from 330 ms on. With reduced motion it's 0 all along.

**Fix:** the test asks again until the item is on its picture. If it never gets there, the test still fails.

**Changed checks (old → new):** the item within 2 px of its picture, measured once → the same limit, polled. The card's room under its last
button is measured after that, same limit.

**Checked:** 8 of 8 on the phone, no retries (it's a phone-only test); typecheck.

**Lane:** light.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
