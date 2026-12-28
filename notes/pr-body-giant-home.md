**What changed:** the Home button on "That game has ended." (1 v 1) filled the whole screen. `.btn` grows in a row, and these pages are columns, so it took all the height left. One rule now covers every page of a few words and a button (`.screen.center > .btn`), in place of the fix that only covered the error page.

**Player-visible:** that button is a button's height on the ended 1 v 1's page, a match or Squads lobby you can't join, and "Skip to the result"; at most 360 px wide on a computer.

**Checks changed:** none loosened. Added: `e2e/back-into-match.spec.ts`, "back to a game that ended meanwhile", measures the 1 v 1's Home (549 px on the old build, so it failed there; passes now).

**Looked at:** 393 and 360 px phones, a tablet, 1536 x 730, light and dark.

**Lane:** light (CSS).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
