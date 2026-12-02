## e2e: town-chat:1075 holds the page's date for the 15 s wait

**Lane:** targeted (test-only: `e2e/town-chat.spec.ts`, plus docs). No game change; players saw nothing wrong.

**Cause:** the test raced a real 15 s. After the first send it checked that typing closed, tapped to open it again and tried to send
"too soon", about ten round trips to a page drawing the town. Measured locally, these took 2 to 4 s on a quiet machine and 11 to 14 s with
the CPU busy. On a slow runner they took more than 15 s, so the try came after the wait and really went. That gave the two failures #1158
found on 3 of 6 runners: no gray line (`:1142`), or no replacement line (`:1149`).

**Fix:** the page's date stands from just before the send (`page.clock.setFixedTime`) and the test moves it. Its timers keep running, so
the live line keeps asking. (`pauseAt` was tried first. Under load, the local server forgot the room after about 10 s without a
request, and the first line left the log.)

**Proof:** `--repeat-each` 2 of 2 on a quiet machine, and 3 of 3 beside four busy loops with the browsers at nice +10. Before the fix,
that load put the second try 11 to 14 s after the send.

**Checks changed (old → new):**
- the first try's N: a range from the send's timing → exactly 15
- the second try's N: a range → exactly 12 (3.5 s on); "no more left than the first" is now 12 < 15
- added: a try at 14.999 s still gets "1 second" and nothing goes; at 15 s the words go (was: real time past `seenAt` + 15.5 s)

docs/decisions/2026-12-02-town-chat-wait-clock.md; lesson in `.claude/LESSONS.md` and `docs/history/lessons.md`.
