# An ended 1 v 1's Home button filled the screen (Dec 28, 2026)

Eric, Dec 28, with a picture from his iPhone of "That game has ended.": "idk wtf this bug is".

- **Cause:** `.btn` has `flex: 1`, meant for buttons side by side in a row. `.screen.center` is a full-height column, so a button straight in
  it took all the height that was left (549 px on the test phone). The error boundary's page had met this before and was fixed for itself only.
- **Fix:** one rule for every `.screen.center > .btn`: its own height, and at most 360 px wide on a computer. That covers the ended 1 v 1, a
  match or Squads lobby you can't join, and the "Skip to the result" page.
- **Check:** `e2e/back-into-match.spec.ts`, "back to a game that ended meanwhile", measures the 1 v 1's Home (549 px before, 50 now).
