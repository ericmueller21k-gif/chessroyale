# Menu sounds: D for select, and no open/close sound at all (#1149). Opus, medium. About 30 minutes

Branch `claude/menu-sounds` (PR #1149, head ff7f9f9f; merge origin/main first). Eric, Dec 2: "I think D is good for the select. ... this
open and close. I don't want that in the game at all." So:
1. `MENU_SOUND.select` stays "D"; delete the E and F candidates from `menu-sounds.ts` and the setting's choice (only D remains; keep
   `level`).
2. Remove the open and close sounds entirely: every `play("menuOpen")` / `play("menuClose")` call (BossDock.tsx:138 and :824,
   GamblingWarning, PageLayer, RewardBox, TokenBox, UnlockNotice, WelcomeNotice, Coins.tsx:234/:407/:433, Crates.tsx:1576/:1726/:1800:
   check each with grep), the names in sound.ts's types, tables and warm lists, and `open`/`close` in menu-sounds.ts. Where a call sat in
   an expression (a ternary's `: play("menuClose")`, `(play("menuOpen"), setAt(i))`), rewrite it plainly; nothing else about those taps
   changes (a greyed refund tap still does what it did, silently).
3. Tests: `boss-sounds-own.test.ts` follows (only select, D); add one check that no code calls menuOpen/menuClose (a grep-style test as the
   file already does for the pack). Update the decision note (Eric's words), god-king.md, the PR body (`notes/pr-body.md`: D chosen, open/close
   removed, checks changed old → new).
Typecheck + the app's unit tests for sounds. Push; four-line report. Don't open a PR or wait on CI. Commits end only with
`Claude-Session: <your session URL>`. American English.
