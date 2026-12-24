# Words that fit nowhere aren't searched for again and again

On a phone the ninja's words have no place by his head, and the game looked for one ten times a second while they were up, laying the page out dozens of times each time. Since #1670 that made a slowed phone's frames up to 267 ms long.

A search that finds no place is now remembered with everything it read: his head, the box's size, all it keeps off, the window's size. While all of that is the same, the answer is too, and it isn't asked again. Any change searches at the next look (100 ms), so room that opens without his head moving is still found, and no slow retry is needed.

**Player-visible changes:** none but smoother frames. Words stand where they did.

**Where words stand, old and new**
- 1,848 skipped searches were run anyway in a test copy (16 solo battles): none would have answered differently.
- The ninja, the Bunny and the God King against Boingo and Moo & Moon at 440x786, 390x664, 360x640 and 1536x730, 12 set lines each: on the three phones every place is the same. At 1536x730 places differ by 1 to 14 px as figures breathe; the old build differs from itself the same way (6 px at most in what I compared), and the new code skipped no search there.

**Frames** (4x-slowed browser, old and new in turn, 3 runs each, then 3 more of the new): the ninja's 95th percentile in his best battle 33 to 50 ms → 17 ms in all six. One of the six still failed the test, on its longest frame (67 ms, 50 allowed): each new line's first search takes 9 to 97 ms there. Before, 2 of 3 failed.

**Changed checks:** none. New: three unit tests for `searchOnce` (no new search until something changed; placed at once when room opens; a place found is never remembered).

**Docs:** what the four boss frame tests measured, in `docs/areas/bosses.md`; a lesson; the decision.

**Tests:** typecheck, the speech unit tests, and locally the strip, open Chat, "words stay put", Dash's and the subtitles' specs (7 passed).

**Lane:** targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsYpNBKRkUssxUL881
