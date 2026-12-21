# Hide puzzles on the 1 v 1 search's puzzle board

Branch `claude/hide-puzzles`. Lane: targeted (a stored setting and loading logic on a screen).

## What changed for players
- A small checkbox, **Hide puzzles**, sits at the top right of the puzzle board on PLAY's 1 v 1 search, where Retry was.
- Checked: no puzzle shows and none loads. The board keeps its size and place, empty and dimmed, with the difficulty and Retry greyed.
  It stays checked on this device (reloads, new searches) until it's unchecked; unchecked, a puzzle loads and starts as before.
- No spam: a tap while the puzzles load, or within 500 ms of the last change (`SEARCH_PUZZLES.hideTapMs`), is ignored.
- Retry is now plain text with its ↻ icon, just under the board and flush with its right edge (on the board it would cover h1).
  Its tap area is 44 px tall, from the board's bottom edge down. To make room the board is up to 30 px smaller where height limits it
  (small phone, laptop, 1024 × 768); elsewhere it's unchanged.

## How
- `search-puzzles.ts`: the list is no longer bundled with the search; `loadPuzzles()` fetches `search-puzzles-*.json` (its own file) once,
  only when puzzles are on. The build was checked: the list sits in that file and the scenes' chunk only.
- `prefs.ts`: `searchPuzzlesHidden` / `setSearchPuzzlesHidden` (device storage; no preference follows the account yet).
- New scene `duel-search-hidden`. Area page, internal Handbook and `docs/decisions/2026-12-21-hide-puzzles.md` (125 words).

## Changed checks (old → new)
- None changed or removed. Added to `e2e/ranked-1v1.spec.ts`: "Hide puzzles (Dec 21)": Retry under the board, flush right, and
  neither tap area covers a square; checked → no puzzle, same board box, Retry disabled; reload → still checked and nothing fetched;
  ten fast taps → one change, one fetch, a puzzle plays.
- `packages/app/test/search-puzzles.test.ts` reads the list from the JSON directly (the module no longer exports `PUZZLES`).

## Tests
- Typecheck, app unit tests (288 files) and `scenes.test.ts` pass. Local e2e (phone): the new test and "nobody to play (Dec 17)" pass.
- Key-size sheets (unchecked and checked, light and dark), looked at cell by cell: branch `stills/hide-puzzles`, commit 70d43f77b.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt6zNrKuoCDwsASsZL
