# The crate opening's layer can't be scrolled

**The fault:** `crate-banner.spec.ts`, "a bonus crate opens itself…", failed on the desktop project in #1774's run, on both tries: at the end the stage was 25 px higher than before (117 → 92).
From the run's trace: the test tapped an item's tile about 75 ms after the end card was ready, before it was drawn. The browser scrolled the tile into view, and the opening's layer has
`overflow: hidden`, which stops a player's scroll but not that one. The whole layer slid up and stayed there. #1774 changes nothing there; the same test passed in main's last three full runs.

**The fix:** `overflow: clip` on the layer (with `hidden` before it for browsers that don't know it), so nothing can scroll it. No timing, size, place or drawing of the opening changes.

**What players see:** nothing new. The layer can no longer slide by a tap or a focused button.

**Changed checks (old → new)**
- New in "a bonus crate opens itself…": a box put far below the layer is scrolled into view, and the layer's own scroll stays 0.
- "seen" at the end: read once, right away → read until it's cleared (within the usual wait). The app clears it when the end card has formed; a fast tap got there first, once in 12 local runs on main. Nothing removed.

**Proven:** the new check fails on main's build (665 px on a phone, 812 on a computer) and passes with the fix. All of `crate-banner.spec.ts` and `champion-open.spec.ts` pass on phone and computer (24 tests). The bonus crate test alone: 10 of 10.

**Lane:** light (one line of CSS and its check). No key-size sheet: no box moves.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
