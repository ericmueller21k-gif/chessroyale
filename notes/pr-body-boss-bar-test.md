Main's run of 57e2baeda needed a second try on `boss-bar.spec.ts:63` (Moo & Moon at 390 px: "his name beside the status").

**Lane:** light (one test, nothing in the game).

- **Cause:** a boss's entrance is a screen of its own (`.boss-screen`) with its own bar. When the battle starts, the game's screen draws the bar again. The test began measuring at the entrance, and on a slow machine the change came between two of its readings: the name it held was no longer on the page (a font size of NaN). Watched in a real battle, the bar is drawn anew only up to that change, never after it.
- **Fix:** the test waits until his battle is under way, then measures.

**Checks changed:** none in what is measured. `boss-bar.spec.ts`, "…'s bar: no skulls…": waits for the bar of `.screen.game` without `.boss-screen` (was: any bar).

**Checked:** that test for every boss, phone and desktop: 28 passed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
