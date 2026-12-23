# The friends page still "Loading…" after 5 seconds (flaky, Dec 23)

Branch `claude/friends-loading` from main. `rules-common.md`, `docs/areas/front-door.md` (friends), LESSONS.

**Seen:** #1687's run (51225314494, shard 9, desktop, sha 6d50ecc18, a pure move of Auto Chess files, so not its doing): `e2e/friends.spec.ts:252` ("friend bots"), first try, line 263: 0 rows of 8 after 5 s. The page's snapshot (artifact `e2e-report-shard-9`, `data/1486ebea….md`) shows the friends page with its search greyed and "Loading…". The recording there is of the second try, which passed in about a second. The test adds the bots, reloads home, waits for PLAY, opens the friends page.

**Find the cause:** how can the list not be there 5 s after a reload? Follow every path of the first load: `/api/friends` asked before the account is ready (`me?settle=1`), an answer that is dropped as out of date, a request lost with the reload, the "asks again by itself" of Dec 21 and how long it waits, a slow server (22 minutes into a busy runner). Reproduce it by holding back or reordering `me` and `friends` with `page.route`, not by repeating the test and hoping.

**Then:** if a player can be left on "Loading…" for seconds with a good connection, fix that in the app, with a check that fails without the fix. If only the runner was slow, say so with the numbers, and give the test the wait the page's own retry needs (its real worst case), never a guess. Don't widen a timeout without naming what it waits for.

Lane: targeted. A note of at most 80 words, `pr-body.md` of at most 20 lines. Hand back the sha; don't open the PR.
