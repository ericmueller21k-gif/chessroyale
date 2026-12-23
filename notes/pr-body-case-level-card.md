## What changed

- **The case page's 1 v 1 level card** shows one line: the level, how far past its bar, and how many of the listed games were read. The
  numbers fold under "The full numbers", without the reasons the case's own reason says already. The press stays above the fold.
- **The 1 v 1 games** that were read come before those "Not checked yet", each part newest first.
- **Wins written late:** solo's 5 paid wins a day and a friends' lobby's one paid win a day per opponent count only their own day's wins
  (`winCap`). A win written after the day turned lost its 50 XP to the next day's wins.

Merges cleanly with #1734, which changes other parts of `xp.ts`; the two together pass.

## Player-visible changes

None on screen: the page is for admins. A player's win written late now pays its bonus.

## Checks changed

None changed or removed. New: one test of the page in `fairplay-duel-detection.test.ts`, one of late wins in `xp.test.ts` (it failed before
the change).

## Tests

Lane: the impact map says full (`admin.ts`, XP); the director decides. Run here: typecheck; the XP, coins, quests, rewards and fair-play
page tests (194); the ranked 1 v 1 e2e that reads this card, on a computer.

Stills (phone, phone with the fold open, computer): `stills/case-page`, `case-level-*.png`
(https://github.com/ericmueller21k-gif/chessroyale/tree/379997a3028300d6d449de2c4058003bc11f1b8e)

Decision: `docs/decisions/2026-12-23-case-level-card.md`. Area page: fairplay.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvUdBb7SMsZaWC57eX
