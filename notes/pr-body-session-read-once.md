**The session is read once a request, and a sign-in that waits says so**

**What changed**
- When the ban gate reads the session, the same statement now brings the account, and that request's route uses it (`accounts.ts` `userOfRequest`). The row is kept by the Request, used once, only for the same token, and never when a session ended on this instance since the read was asked, whatever ended it (a sign-out, a ban's answer, Delete account, a resident's new sign-in, a chargeback's closing). Nothing is kept across calls.
- `verifyEmailCode` also checks `state.failed`: a sign-in whose two-minute wait runs out fails, and the account shown from before goes, since this browser is no longer signed in to it.

**Player-visible:** while the busy servers can't read the account yet, the sign-in box says "Servers are busy. You're in line…" (the loading screen's own words, no new text), in the last message's place or the age question's. The box's height is the same before and during the wait at all 8 key sizes, on the landing and in Settings. Sheets: branch `stills/session-read-once` (4ef2b0816), light theme.

**The count** (500 signed-in players, one local run each): session reads 5,913 on main, 4,998 now (11.8 to 10.0 a player). The split by caller: `reports/load/local-500-sessions.md`. Live has many instances, so the saving there will differ; it isn't measured.

**Lane:** full (sign-in and security): needs the `full-e2e` label and a fresh reviewer before the merge.

**Must hold → test** (`arrival.test.ts`, "the session read once a request")
- Signed out, everywhere, expired, banned, closed: refused on the next call here, the gate's answer kept or not.
- A sign-in inside a request answers with the new account; a row from before any session ended isn't used, nor one still on its way back when it ended (each way of ending; the chargeback's in `stripe.test.ts`).
- The gate's read refused: the request goes on, and an overload in the account's own read is "busy", still signed in.
- `ban-sign-in.test.ts` and `sign-in-races.test.ts` pass unchanged.

**Tests:** typecheck passes. Unit, 24 files, with main merged in: 511 passed. Local e2e, before the review's fixes (server only), phone only: the 7 sign-in tests passed. The full specs and the desktop project haven't run; CI will run them. Each guard broken on purpose made a test fail; "the box keeps its age answer while waiting" is caught by the e2e test only.

**Changed checks (old → new)**, all in `arrival.test.ts`, statements/trips at most:
- `/api/me?settle=1` 24/16 → 23/15; `/api/events` 4/4 → 3/3; `/api/quests` 10/4 → 9/3; `/api/friends` 8/8 → 7/7; `/api/trades` 5/5 → 4/4
- `/api/me` with a bit of everything 17/4 → 16/3; "any one trip refused" 4 trips → 3 (`[200,503,503,503]` → `[200,503,503]`); "first load refused at any trip" up to trip 7 → 6
- Added: 6 in `arrival.test.ts`, 1 in `stripe.test.ts`, 1 in `account-load.test.ts` (and `inLine` checks in its in-line test), 1 in `landing.spec.ts` (phone). None removed; no guard test of `eric.md` touched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRss3jLsy1rvQomohWX
