# The Champions tab shows at once, and the front page's clip always plays

Two small faults that shaky tests turned up today. Both are real for players on a slow or busy device.

**1. The shop's Champions tab** drew every picture of every champion's standing and moves (about 450) before it showed anyone, a slice a frame. "Loading champions" stayed 1.5 s on a fast machine and 6.2 s with the processor slowed 4 times. Now each champion's first picture is drawn and the tab shows; the rest are made a few each frame while they stand, as the preview already did. "Loading champions" still shows while the tab's files load. `docs/decisions/2026-12-22-champions-tab-fast.md`.

Measured (phone, tap to shown): 1.5 s to 0.5 s; slowed 4 times, 6.2 s to 1.8 s; slowed 6 times, 10.4 s to 2.4 s. The tab's `@perf` test: no frame over 20 ms in the display's first eight seconds.

**2. The front page's slides.** A slide plays its clip once the browser says it's in view. A busy device can report "not in view yet" and "in view" together, and the code read only the first, so that slide's clip never played. It reads the last now. This was the flaky `landing.spec.ts:604` in main's run on 65778ad36.

**Changed checks, old to new**
- `champion-tab.spec.ts`: the page's frames are now held while the tab opens, and all seven champions must show without them (it fails on the old code). The 30 s wait #1680 gave it goes back to the usual 5 s.
- `champion-capsule.spec.ts`: the same wait, 30 s back to 5 s.
- `landing.spec.ts`: one new check, the two reports arriving together (it fails on the old code).

**Player-visible changes.** The Champions tab opens about three times faster and looks the same once open. The front page's clips play on a busy device.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
