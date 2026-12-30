Eric, Dec 30: a switch in the 1 v 1 search for a Focus mode that "makes the entire 1v1 screen total barebones", as "a clean separate code for it stripped of the extras".

**What changed**
- With the switch on, a 1 v 1 opens on its own small screen (`screens/DuelFocus.tsx`), chosen once as the game loads (`components/DuelScreen.tsx`). It has the board, names, ranks, clocks, whose turn it is, draw, resign and the menu.
- What decides the game was moved out of `screens/Duel.tsx` once and is shared by both screens: `duel-game.tsx`, `VoteFrame.tsx`, `StageFrame.tsx`. The normal screen looks and plays as before.
- Everything that pops up by itself waits behind one gate (`components/Popups.tsx` in `main.tsx`) until the game is over. A lost connection still says so.
- The normal end page follows, with the champion's finisher, rewards and chat.
- A reload into a Focus mode game no longer loads the match's other screens.

**Measured**, a reload into a game under way, cache off, file sizes before compression, the chess engine (the same in both) left out: 45 files and 3.27 MB against 116 files and 5.77 MB on the normal screen; the scripts are 2.34 MB against 4.78 MB. Elements drawn in the game: 96 against 130 on a phone, 99 against 133 on a computer. A game reached from home saves less download, because home already fetches the match's screens.

**What players see**
- "Focus mode" with a switch and a "?" by the 1 v 1 search's title, and the same switch in Settings, 1 V 1. It's off to begin with and kept per device. A device that had the old Focus mode on keeps it on, and now gets all of this: there's one switch with one meaning.
- No etching pop-ups, yours or your opponent's, and no pawn's tap card. The counts still go up on the server, and an opponent without Focus mode sees everything. On a computer the left menu stays (Eric, Dec 30).
- The "?" says: "Your 1 v 1 games show only the board, the names and the clocks, with chat and notifications off until the game is over."
- During the vote the line reads "Tap a time to vote". All of it is in the six languages.
- Only moves, captures and castling sound during the game.

**Checks changed (old → new):** `tutorial-duel.test.ts`, "everything lit or tapped is named on a real screen": it looked for the names in 9 files → 12, with `duel-game.tsx`, `StageFrame.tsx` and `VoteFrame.tsx`, where some moved. The check itself is the same. None removed.
**Added:** `packages/app/test/focus-mode.test.ts` (the screen's imports, the gate, the switch) and `e2e/focus-mode.spec.ts` (the switch; a real game between two browsers, one with it on and one without, with a reload in the middle).

**Run locally:** the typecheck; all of `packages/app/test` (5,312 passed, 4 skipped); the new spec on phone and computer; `ranked-1v1`, `finisher-1v1`, `scoresheets` and `vote-hint` on the phone project (36 passed). With Focus mode on, copies of the Weekly Cup and town bot tests passed on phone and computer. CI runs every spec, because `main.tsx` changed.

**Stills:** branch `stills/focus-mode` (8 key sizes, light and dark, and the six languages).
**Lane:** targeted. No server change and no stored column. Decision: `docs/decisions/2026-12-30-focus-mode.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvvFZAP1jVE6HYVws5
