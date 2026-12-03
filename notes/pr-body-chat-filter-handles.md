# Chat filter: handles after an app's name (delta review of #1211)

**Lane:** targeted (a filter rule; `text-filter*.ts` is a foundation path in `e2e/areas.json`, so CI runs the whole suite).

## What changed
- **D-S1, false refusals fixed.** After an app's short name, a face with an underscore ("dc T_T", "ig o_o", "ig x_x", "T__T") and a game
  word run into a number ("ig game10 was close", "ig top10", "ig move20", "ig elo1500", "ig im2400", "dc move30") are no longer read as a
  handle. An underscore handle needs 4 characters or more and isn't a face; `GAME_WORD` (the review's list) never counts as one.
- **D-S2, misses caught.** A dash, arrow or dot between the app and the handle ("snap - joey_2011", "snap -> joey_2011", "ig→joey_2011",
  "snap.joey_2011"), "@" straight after ("ig@joey_2011"), and the reverse "joey_2011 on ig" (`HANDLE_BEFORE_RE`) are refused as contact details.
- **D-N2.** `seatName` now cuts at 16 with `checkName`'s tidy (`cut16`, moved into `text-filter.ts` and shared), so a seat keeps a whole first
  emoji instead of becoming "Player N". It also trims a space left at the cut, as `checkName` does.

## Player-visible
- Those ordinary lines now send; the dodges above get "No links or contact details in chat." No new text.

## Checks
- Added to `text-filter.test.ts`: the review's delta probes as real tests (every refusal and pass), plus "play it on steam", "gg on tt",
  "e4 on ig", "ig. nice", "dc. again", "snap -- what", and two `seatName` cut cases. No existing check changed or removed.
- Every string literal in `e2e/` (14,201) through `chatRefusal`, `nameRefusal` and `seatName`, old vs new: none changes outcome
  (only `seatName`'s trailing-space trim at the cut).
- Typecheck green; `packages/server` + `packages/core` unit tests 2,725/2,725 (text-filter, chat-mod, accounts 93/93).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRroepeKz3zLKQFteKx
