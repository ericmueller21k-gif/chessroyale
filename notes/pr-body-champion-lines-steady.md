# Three Last Stand lines for every champion, and words that stay put as they type

Three small follow-ups to #1670, from the director: third Last Stand lines, words that stay put while a line types, and the Champions tab's preview effects whole.

## What players see
- **Every boss has at least three Last Stand lines for every champion.** Twelve had two left for a champion who isn't a king. Their new `championAttack` lines are used when fewer than three of their own fit.
- **No word changes rows while a line types.** On main it happened to 393 of 1,279 champion lines at 1536 x 730 and up to 117 of 1,406 boss lines on a phone.
- **"fi" and "fl" are two whole letters in speech bubbles.** They were squeezed into one once typed.
- **42 lines are shortened by a word or so**, since whole letters are wider and their boxes would have grown a row.
- **The preview's effects are no longer cut by the stage's left edge** (Reina, the Goose, the Baboon and the Ninja).

## How
- CSS only for the words (`styles.css`): letters 0.0002 px closer, so the browser's rounding comes out whole; no joined letters; an unseen joiner after a fully typed line, so its rows are balanced as they were while it typed. The subtitle under a champion's noise keeps its own spacing.
- `champion-tab/effects.tsx`: the square he strikes has its middle at least 0.97 of its side from the edges (was 0.8). The farthest effect, Reina's, reaches 0.95.
- `boss-beats.ts`: `championAttack` is added when fewer than three lines fit (was two).

## Results
Full sweep by hand (`SWEEP=1`), every line at the nine sizes (eight key sizes and 1536 x 730): **0 of 1,279 champion lines and 0 of 1,442 boss lines move.** It ran before the last two merges of main; the short spec passed again after the first.

Boxes compared with main, every line at the same nine sizes: 3 are a row taller, at one size each. Each stands over empty space, covering no word, button, number or piece, as on main.

| Line | Size | Box on main | Now |
|---|---|---|---|
| The Gardener: "Mind the flower beds." | 900 x 700 | 206 x 37 | 206 x 52 |
| The God King: "Up again. The fight goes on." | tablet across | 173 x 57 | 173 x 74 |
| The Bunny: "That tile is hot! Please don't stay long." | tablet across | 173 x 78 | 173 x 91 |

Up to 40 champion lines (at most 11 px) and 28 boss lines (at most 18 px) have a wider box at one size, within the boxes' own limits.

Typecheck and unit tests pass (4,751 in the app). After one more merge of main (its Chess Town change and test clock helper): typecheck and the 219 tests nearest this change.

End to end, before that last merge: the speech, bubble, boss bar, silly champion, Hidden Boss and Champions tab specs, phone and desktop. 80 passed and 9 failed while the unit tests ran beside them on the same machine (load about 20); all 9 passed on a quiet rerun. CI is the check that counts.

Still, the God King's line at tablet across, main left and this PR right: branch `stills/champion-lines-steady`.

## Checks changed (old → new)
- `champion-boss-words.test.ts`: at least two different lines for every champion → at least three.
- `dungeon-santa.test.ts`: Santa's moments, 14 → the same 14 and `championAttack`.
- `gardener-wired.test.ts`: his lines as written: `championAttack` added; "Another fine harvest." → "A fine harvest."
- `e2e/silly-fit.ts`: `SIZES` and `eachSize` exported, and `eachSize` can be given fewer sizes. Its own checks are the same.
- New: `e2e/speech-steady.spec.ts` (about 25 s a test: a phone and 1536 x 730, the 60 longest lines, every line with "fi", "fl" or "ff", a tenth of the rest). On main two of its four runs fail: 94 of 248 champion lines at 1536 x 730 and 21 of 245 boss lines on a phone.
- New in `e2e/champion-tab.spec.ts`: no effect cut at any key size. On main it fails at eight of nine sizes.
- No guard in `docs/rules/eric.md` was edited. None removed.

Every new and shortened line, old and new: `notes/lists-champion-lines-steady.md` on branch `claude/director-notes`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRw5bP4qLwKzJui1v9E
