# The party reload flake: the match's chunk inside a 5 s wait (Dec 9, 2026)

- **What broke:** `e2e/friends.spec.ts:399` failed once on #1347's run (phone): after Bo's reload inside the party's lobby, `lobbyOf` read
  `undefined` for the whole 5 s poll (line 452). Its retry passed.
- **The cause is the test's wait.** The app gets back in every time: the reload rejoins with its stored seat, and a reload that comes
  before the seat is stored rejoins through the party's pass (checked by deleting the seat before the reload). Right after, the page
  evaluates the match's chunk, which holds every boss's code. That is one main-thread task of 0.3 to 0.5 s locally and seconds on a busy
  runner, and the poll's reads can't run during it. This is the cause the Nov 17 note found (`2026-11-17-match-chunk-on-intent.md`).
- **The call:** after each reload the test waits for the chunk with a load's budget (`matchScreens`, as the helpers do), and Ann waits for
  it before her Find match. No poll or timeout changed, and the app and server are unchanged.
- **Counts:** at 4× CPU with 4 workers, 12 runs failed 4 times before the fix (3 at reload (a), 1 at (b) with CI's exact message) and
  passed 12 of 12 after it.
