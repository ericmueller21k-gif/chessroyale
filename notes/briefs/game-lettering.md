# Our own lettering (Archivo) on the game screens (Eric, Dec 29: "1, 2, 3, and 4 are fine", with picture 1)

Read first: `rules-common.md`, `docs/rules/eric.md`, `.claude/LESSONS.md`, `docs/areas/languages.md`, `packages/app/src/i18n/README.md`.
**What he approved:** `notes/briefs/pics/todo-eric-font-phone.jpg` (left today, right new). The home, menus and landing use Archivo; the game screens
(battles, 50 v 50, 1 v 1, Squads, Auto Chess, end pages) still fall back to the device's own letters (`styles.css:59`). Same sizes and weights, new letters.

- One place that sets it, not one rule a screen. Pixel type (Press Start 2P), the banners' face and characters' speech stay as they are. Icons, checkmarks,
  arrows and piece symbols that Archivo lacks must still draw. Russian uses the Cyrillic face that's already there.
- **Nothing shifts:** the letters must be loaded before a game screen shows (no flash of the old ones), and every box keeps its size and place. Boards, figures
  and columns measure the same as on main at all key sizes and 1536 x 730. Clocks and points keep digits of one width: no wobble as they count.
- Every line still fits in all six languages: run the languages guard with GitHub's letters both ways (`scripts/github-letters`). Smaller text over bigger boxes.
- A guard test that would need a change: stop and message me with its name, old and new check. Don't edit it.
- Frame rate isn't expected to change; measure a 50 v 50's start once, before and after.

**Hand-off:** branch `claude/game-lettering`; key-size sheets of a boss battle, 50 v 50, 1 v 1, Squads and an end page (stills on `stills/game-lettering`, never in the
branch); one decision note (at most 250 words); `docs/areas` updated if a page names the letters; PR body (at most 40 lines) as `notes/pr-body-game-lettering.md` on
claude/director-notes; the full sha to me. Targeted lane, `full-e2e` run: I open the PR.
