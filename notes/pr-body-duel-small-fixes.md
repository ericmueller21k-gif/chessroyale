# 1 v 1 small fixes from the ranked playtest (F06, F08–F10, F12, F14, F15)

Branch `claude/duel-small-fixes`. Lane: **targeted** (index.html is a shared foundation, so CI runs every spec). Stills: branch
`claude/duel-small-fixes-stills`, commit `3ca9c9c` (before and after, every key size, plus 520 × 480, 683 × 384, 1400 × 520).

## What players see
- **F06** The "Turn your phone upright" panel shows only on touch screens. A computer window 500 px tall or less keeps the game: the
  phone column, its page scrolling to the chat (683 × 384, 520 × 480). At its narrowest strip (220 px) the rank shows as the emblem
  alone, so names keep room.
- **F08** The vote's first-time hint wraps inside its bubble on a small board (two lines at 360).
- **F09** Ranks pop-up: the rank's name and Elo stay whole; the player's name pill gives way first.
- **F10** A narrow strip (360 phone) drops the rank pill's points ("Gold III") and the clock's spare width: "Ann Ranker" reads whole.
  On a computer the status chip is never narrower than "Your move".
- **F12** An aborted game's result (and a bot's or the town's) is a card over the board's middle. The footer, the row under the chat
  and the chat keep their boxes; Offer a draw shows grayed and Leave/Resign stays in place, grayed.
- **F14** On a board under 420 px (all phones), the 8 quick lines are two rows of four on your third and second ranks, two squares
  each, one line at 12 px (were 33 × 33 px with 8 px words).
- **F15** Versus moment: each name has two lines' room, its words at the foot, its size at most a tenth of its column, so names
  and pills are level at every size (16 letters fit on one line now). No new text.

## Changed checks (old → new)
- `home-layout.spec.ts` "a phone held sideways…": 844 × 390 covered in both projects → covered on the phone project; on the
  desktop project (a mouse) not covered, PLAY visible.
- `ranked-1v1.spec.ts` "the start (Eric, Dec 13)": 8 lines one a square on the third rank → on a board under 420 px, two rows of
  four (third and second ranks), two squares each, each on one line at 12 px or more; one a square otherwise.
- `ranked-1v1.spec.ts` "a first move that never comes": added: the footer's and chat's boxes unchanged by the abort, the card
  inside the board, Offer a draw disabled.
No guard test of `docs/rules/eric.md` was changed.

## Tests
Typecheck; `duel.test.ts` (16). Locally, both projects: the three changed checks, "the stage fits", "ranks in the game", the town
bot's resign and the Weekly Cup's forfeit (both read the result card): all pass. Decision: `docs/decisions/2026-12-17-duel-small-fixes.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvvMzygfQkw6ab5t1U
