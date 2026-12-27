# A player cut from a 50 v 50 who leaves is told what they earned (Dec 26, 2026)

Found by walking the game as a new player: 98 of 100 are cut, most leave, and their XP, coins and crates came later without a word.

- **Leave notes the match on the device; home shows its reward in one pop-up once it's paid:** the end page's reward card with your place, the
  XP and the coins, and OK. One of home's pop-ups, so it keeps their rules: one a visit, and never over an invite or a window you opened.
- **It asks `/api/xp` 10 s after you left, then once a minute**, only with home in view and clear: 30 requests at most over a match, about 30 minutes.
- **Home's own look, and the time you left (Eric, Dec 26: "This one doesn't need to be blue"; "maybe if there was an ID or like a time or something
  when they left, so they're not confused if they come back like a day later"):** the time and the day. No ID: players see one nowhere else.
  White in light mode, black and gold in dark mode (Eric, Dec 27: "Color popup should depend on what your mode is like light or dark mode").
- **Kept a week:** the app says how long ago you left (`ago`), and the server looks that far back. After 3 hours it asks once each time the app opens.
- **A match that paid nothing shows nothing.** So the confirm says "anything you earned".
- Only 50 v 50. A raid's and Squads' leavers are as they were.
