# The way home shows when a game you're coming back to doesn't answer

Branch `claude/small-fixes-dec30-2`, one commit on top of #1934 (merge that first). A line in `docs/decisions/2026-12-30-small-fixes.md`.

**What changes for players.** You open the app with a game still going, in a window of another size than you played it in, and the server
doesn't answer. The page's loading cover ("Almost there…") stayed up for good, over the card that says "Can't reach HunChess right now." and
its Home button. Now the cover goes as the card comes, after the same 4 s. In a window of the same size the board shows, and the card always did.

**How.** Any card under the logo now ends the cover: one question, `onlySplash()` in `shell.ts`, asked in both places that drop it. It
replaces #1934's `waits` class, which did this for the Hidden Boss's page alone. No new texts.

**Changed checks (old → new).** None changed or removed. Added in `e2e/back-into-match.spec.ts`, "back into a 50 v 50": loaded again in a window
of another size with no answer, the card shows, the cover is gone and Home works. It fails without the fix.

**Lane:** targeted.

**Tests:** typecheck clean; app, server and core units 10,158 passed, 4 skipped; e2e "back into a 50 v 50" and the Hidden Boss's four players
passed. With the game's socket and every /api answer held, the card shows and takes the tap on phone and computer, and with the socket held in all
eight key sizes. Stills: `stills/small-fixes-dec30` (d7cffc1b1), `9-way-home.png` and `sizes-way-home.png`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRtLmrC2mosijy2iScJ
