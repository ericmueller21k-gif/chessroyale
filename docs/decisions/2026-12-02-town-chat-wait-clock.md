# Town chat e2e: the 15 s wait runs on the page's date, held by the test (Dec 2, 2026)

**What happened:** after #1158, `e2e/town-chat.spec.ts:1075` ("the typing line…", phone) still failed on 3 of 6 of GitHub's runners,
at its own checks: a "too soon" try showed no gray line (line 1142), or a second try didn't replace the first (line 1149).

**Cause:** the test, not the game. A try inside the wait gets the gray line; a try after it sends, as it should. The test raced a real
15 s: the send's checks, a tap to open typing and the tries were about ten round trips to a page drawing the town. Measured here, they
took 2 to 4 s on a quiet machine and 11 to 14 s with the CPU busy; over 15 on a slow runner, so the "too soon" try really went. A player
saw nothing wrong.

**Fix:** the page's date stands from just before the send (`page.clock.setFixedTime`), and the test moves it. The checks are now exact:
N is 15 at the answer, 12 at 3.5 s on, 1 at 14.999 s, and the words go at 15 s. Only the date is held. A paused clock (`pauseAt`) was
tried first, but it stops the page's timers too, the live line among them. The local server lost its in-memory room once nobody had
asked for about 10 s (a new room each time), so the first line left the log. Proof: 2 of 2 quiet and 3 of 3 with the CPU busy (four
busy loops beside the run, the browsers at nice +10).

**Checks changed:** N's ranges (between the latest and the earliest the wait could end) became exact values: 15, then 12. The
"no more left than at the first try" check is now 12 < 15. One check was added: a try at 14.999 s still gets the gray line, and nothing
is sent.
