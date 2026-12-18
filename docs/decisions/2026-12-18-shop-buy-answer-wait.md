# The crate buy's check waits for the server's answer (Dec 18, 2026)

`e2e/shop.spec.ts`, "crates and the bundle for coins (Dec 13)", flaked on PR #1471's run (desktop, passed on retry). The tap on Buy had
landed: the failed attempt's page snapshot shows both buttons grayed, so the buy was out. The server hadn't answered within the 5 s that
`toHaveText` waits for the bought line. Locally the answer takes 28 to 132 ms (64 runs, some pinned to 2 cores beside the heaviest room
tests), so it was a rare slow answer on the CI runner, not the app.

**Change:** each of the test's three buys waits for `POST /api/shop/crate`'s answer that the pop-up acts on (any status under 500; a 5xx
is asked again), and then checks the pop-up's words in the usual 5 s. The words, rows and sizes checked are unchanged. A server that never
answers still fails the test, at the wait that names the request. With a 6 s answer forced by a route, the old wait failed with CI's exact
message and the new one passed; 20 of 20 runs passed.
