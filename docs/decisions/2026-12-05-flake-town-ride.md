# The admin's ride in the town: saved before the page leaves (Dec 5, 2026)

- profile.spec "rides for an admin" passed only on its retry on #1257's run (47484413809): the town drew you on foot (`ride: null`) for
  20 s. #1257 didn't cause it. Since Nov 30 a locker tap shows Worn at once and saves after, and the test's `goto("/town")` right after
  Worn cut off the save, so the town loaded your old look. Holding the save 1.5 s reproduces it every time.
- The fix: the test waits for "Updating your look…" to clear before it leaves, as a player would see it. No other spec taps and leaves.
  The shop's area page says so.
