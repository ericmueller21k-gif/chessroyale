# Safari: what iPhones and iPads were missing

Our tests run Chromium only. Every screen was opened in WebKit 26 beside Chromium and each box compared, then our e2e ran in WebKit.

**What a player on an iPhone or iPad sees change**
- A boss battle's end page shows the beaten boss and your pawn again. They were gone, a gap in their place (since #1262, Dec 5).
- When Safari's toolbar comes back, the board of a 50 v 50 and a 1 v 1's countdown stays square. It kept its old height, with squares that didn't line up with the board's ends.
- A screen whose file failed to load once opens with Try again or a refresh. Safari kept the failure, so neither worked.
- An upright iPad gets the bigger pages it was meant to have (#1176, Dec 3).
- The words and codes meant to be copied can be selected.
- Russian lines are as tall as English ones; they were 8% taller.
- The dungeon's pickups get their color, and a few small buttons lose Safari's own padding.

On other browsers nothing changes: 153 of 154 screens and sizes were identical, and the other was a sprite caught mid-animation. The board rule, added later: 110 of 110 identical (11 scenes, 10 sizes).

**How**
- Lengths divided with `tan(atan2())` go through a registered length (`--len-a`, `--len-b`): Safari gives 0 for a `vw`, `dvh` or `cqw` there.
- `.board-row > .board-wrap { align-self: flex-start }`: Safari kept the height the row had stretched it to.
- `stale.ts`: a failed `modulepreload` is asked for once more with a plain `fetch` (WebKit bug 270357). It costs one extra request, only after a failure. Own commit.
- `zoom-rects.ts` (new): Safari's box measurements inside a CSS zoom, corrected once for the whole app. At 440x786 its walk up the parents adds, a frame: 0.03 ms in a battle with an ultimate playing, 0.02 ms dragging a piece, 0.002 ms in the town (WebKit 2.52 on a cloud machine, not a phone); the busiest single frame about 0.6 ms (estimated).
- `problems.ts` no longer reports the browser's "ResizeObserver loop" notice, that exact message only.
- The Cyrillic fonts' line height is in the files, replacing `ascent-override`.

**Checks**
- New: `safari-css.test.ts` (5), `problems-notice.test.ts` (1), one in `stale.test.ts`. Changed or removed: none. New or changed words: none.
- In WebKit, before and after: a real 50 v 50 against bots and a boss battle at 440x786 → 440x664 → back; one failed file (dropped, then a 404) and a reload.
- Stills: branch `stills/safari` (main beside this branch, and every key size of the five screens it changes).
- With #1790 merged in locally: its end pages (boss win and loss, raid, Squads; three phone sizes and an iPad) are the same in Chromium, and within 3 px in WebKit but for one Squads row at 390 px that wraps, as before.
- Not checked: a real iPhone. The keyboard over a field can only be looked at there.

Lane: targeted. `main.tsx` is a shared foundation, so every spec runs. Decision: `docs/decisions/2026-12-24-safari.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvcG5KrMHNdVbX8Nf9
