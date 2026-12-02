# The crate opening's first second (Dec 2, 2026)

- Eric, Dec 2, opening Beta Crate Series 001 from its page (8 crates, 189 keys): "still is like a little wonky, like right when the
  animation starts. It's just like it's weird."
- Recorded on an emulated phone at 4× slower, a big locker against a fresh one: the locker's size made no difference. In the first
  ~650 ms only about four frames reached the screen. The crate page under the layer redrew its odds rows (an item picture each) at the
  tap and again when the answer brought the locker back. The stage forced a layout after each style change and made its light masks
  on the first opening. The gold line was drawn bright, then dimmed as the strip was set up. The box was measured while its drop's
  first frame held it 340 px up, so the item came down from above the strip instead of rising out of the box.
- The fix: the odds are one memoized `CrateOdds`; the stage reads every size before any animation exists; the masks are made in the
  app's first idle moment; the line's CSS is its resting glow (0.85). Tests: `expectOpeningStart` (line steady until the spin, the
  rise starting in the box) and crate-banner.spec's odds left untouched.
- **Then Eric's spec (via the director, Dec 2; "big boy crates" are Big Boy's Boss Crate):** "You click open on a crate. It waits until
  it's fully ready, and then it loads, and it sits there and shows, doesn't ... move at all. Then it starts and does its little slingshot
  startup animation"; "it's not a consistent feel". Measured over 10 openings in a row each, the still before the pull-back varied
  350–833 ms (4× slower), 167–217 ms (full speed), 384–762 ms (WebKit), as it waited on the server and the setup. Now the first strip
  waits unseen under "Opening…" for the answer, its sounds and the fonts, shows, and holds still `CRATE_OPEN.stillMs` (400 ms, my call:
  long enough to see it sit, short enough not to drag) from its first frame shown, on the animation clock: 400–417 ms in Chromium at
  either speed, 402–440 ms in WebKit, Beta and Big Boy's alike. The wait itself (tap to strip shown) still depends on the server.
- My call, not fixed here: on WebKit (Eric's iPhone) the strip's motion blur is an SVG filter over a 4,700 px strip, painted in
  software. Headless WebKit on Linux can't show iOS's compositor, so I measured but didn't change it. If the start still feels off on
  the phone, the blurred copy is the next suspect (a CSS `blur()` or no copy).
