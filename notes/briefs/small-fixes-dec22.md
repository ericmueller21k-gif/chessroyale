# Three small fixes: a screen that opens without its styles, a minion resumed from home, and three slow unit tests

One branch, `claude/small-fixes-dec22`, from main (552d586865 or newer). Each fix its own commit. In this order; push after each.

1. **A screen opened on demand whose CSS file alone fails shows unstyled until a reload.** Seen by the shop's helper in Chromium: Vite's
   preload fails for the CSS, `stale.ts` prevents its error, and the screen opens without its look and never asks again. Show it first
   (block one lazy screen's CSS in a Playwright route). What a player should get is what a failed JS file already gives: the same "Check
   your connection…" and Try again (`lazy.tsx`), the page loading again only by the rules at the top of `stale.ts`. Reuse them.
2. **A normal minion's fight resumed from the home card may not hand its result back to the maze.** Read in the code, never run. Start a
   maze fight, leave to home, resume from the card, win it (and in a second run lose it), and see what the maze does with it. If it
   works, say so and add one check to an existing spec. If not, fix it where the result is handed over. #1658 (two boards,
   `claude/two-boards-like-normal`) changes nearby code and merges first: read it, don't copy it, and say if it already settles this.
3. **Three unit tests near their 5 s limit:** `arrival.test.ts` "signed out, signed out everywhere" (server), `recluse-room.test.ts`
   "leans in so his reach is short" and `stand-on-page.test.ts` (app; the last grows with every champion). Find what takes the time and do
   that work once or less often. No limit raised, no case dropped; report each one's time before and after, alone and in the full run.

Out of scope: `components/two-boards*`, `champion-*`, the town (open PRs #1653, #1655, #1658, #1659 and the capsule).
Lane: targeted. No new screen: fix 1 uses the existing words. If something a player sees changes, one sheet at every key size.
PR body at `notes/pr-body-small-fixes-dec22.md` on `claude/director-notes` (40 lines at most; test checks changed, old to new). Send the
director the final sha. Rules for every helper: `notes/briefs/rules-common.md`.
