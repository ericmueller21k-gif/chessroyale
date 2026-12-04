# Five flakes on Dec 4, 16:50 to 19:05 UTC: no common cause (Dec 4, 2026)

- **No one cause.** Shard times on main matched the clean runs before (788 to 1,328 s a shard, as the day's earlier runs), and nothing merged
  in the afternoon added load or a timer to every page. Each flake had its own cause. Two of the tests were new that day (town-controls
  and tower-party).
- **formats.spec:136 was the app.** A freeze's cold burst on your back row (`.pw-frost`, grown to 2.1 squares) reached 1 px below a
  1080 px window during the boss's reply, which gave the page a scrollbar. A boss battle's column on a computer already clipped sideways,
  and now it clips at the bottom too. The column is as tall as the window, so nothing you see changes. The test's frame log now names
  whatever reaches past the page, and the check itself is unchanged.
- **town.spec "tables full" was the app and the test.** Setting the same card again (its Play greyed) forgot where it was last written.
  `placeCard` writes only after a move of 0.05 px, so the card moved 0.1 px. The same card now keeps its place. The test also waits for
  the camera to settle after the card opens, because a tap sets the camera following you again after the last card's glide.
- **town-controls.spec:514 was the test.** A walk toward a square a bot stands on ends on the free square beside it (`destFor`), so the
  first walk is now waited for wherever it ends.
- **town-chat.spec:1309 was the test.** The chips' own places were read while the bots walked, and a passing name tag nudges a chip
  6 px a step. The town is now held still before those places are read, as it already was for the log.
- **tower-party.spec:244 is not fixed.** The server got the 🏆 and both picks during play, yet in about 2 of 30 local runs the floor
  didn't end on both pages within 120 s. It needs a server-side look of its own, so it stays in the queue.
- **town-afk.spec:157 (round 2) was the test's clock.** Playwright's running clock ends each batch of a page's timers at the time the
  batch began, so after a long frame the page's `Date.now()` steps back (up to 0.8 s locally at 6x throttle; the failing run had a
  2.9 s stall as Ann hid). She was marked hidden seconds ahead of the time the pause was read from, so the 5 s jump left her under the
  4 s limit, and coming back forgot the hidden time. Her clock now stops before she hides, so she is hidden for exactly the 5 s the test
  moves on. The app is right as it is: a real phone's wall clock doesn't step back after a busy frame. The checks are unchanged.
