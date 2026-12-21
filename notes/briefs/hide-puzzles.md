# Brief: "Hide puzzles" on the 1 v 1 search's puzzle board (Eric, Dec 21)

Fresh helper. Opus, effort high (a stored setting and loading logic on a screen). Targeted lane. New branch `claude/hide-puzzles` from
main. `notes/briefs/rules-common.md` holds; read docs/rules/writing.md and .claude/LESSONS.md.

Eric, Dec 21: "for the 1v1 puzzles in ranked queue put a tiny checkbox on the top right of the board like this [ ] hide puzzles, and if
this is checked is stays checked and puzzles don't load or show for that player unless rechecked, make sure you can't spam the button tho,
it can replace retry button area, and retry and move to just the text retry with the little icon and be at the bottom right of the board
flush with the edge".

Code: `packages/app/src/components/SearchPuzzle.tsx` (`dv-pz-head` holds the difficulty and Retry), `search-puzzles.ts`, styles at
`styles.css:~24554`, settings `SEARCH_PUZZLES` in core settings.

Do:
- A small checkbox with the words "Hide puzzles" at the head's top right, where Retry is now. Retry moves to the bottom right of the
  board, flush with the board's edge: plain text "Retry" with its small ↻ icon (no button box). Keep the tap target 44 px (an invisible
  hit area), and it never covers a square a player taps (check the bottom-right square of the board on every key size; if it would,
  sit it just under the board, flush right).
- Checked: no puzzle shows and no puzzle data or engine work loads (lazy-load whatever the puzzle needs, so a checked player never
  fetches it). The board's box keeps its size and place (Nothing hidden, nothing shifts: docs/rules/eric.md): an empty, dimmed
  board, the difficulty row greyed, Retry greyed, the checkbox still there to bring puzzles back. Unchecked: the puzzles load and
  start as today.
- Stays checked: stored for the player. If the account already syncs preferences (find the existing prefs path), store it there so it
  follows the account; otherwise on the device, the house's prefs way. Guests don't reach the ranked queue.
- No spam: the checkbox ignores taps while a change is applying (and at most one change per ~500 ms); a test that taps it 10 times
  fast ends in a sane state with one load at most.
- One e2e check in the existing search-puzzle spec (check → no puzzle fetched, box same size; reload → still checked; uncheck →
  a puzzle shows). Key-size sheet of the search screen checked and unchecked (`node scripts/key-sizes.mjs` or `--scene`).

Prove: typecheck, touched unit tests, touched e2e locally, `node scripts/impact.mjs --diff`. Push; stills on `stills/hide-puzzles`;
PR body to `notes/pr-body-hide-puzzles.md` on claude/director-notes; wait for CI green; report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message. About an hour.
