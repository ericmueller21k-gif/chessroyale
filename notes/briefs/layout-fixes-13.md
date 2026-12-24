# Layout fixes 13 (Dec 24): three findings from the walk at Eric's sizes

Read `rules-common.md` and `wave2-common.md` first. Branch `claude/layout-fixes-13` from main. Light lane if it stays CSS and markup; targeted if a
window's opening changes. Findings and pictures: branch `claude/layout-audit` (16a9f787 or newer), 103 to 105, `layout/found/`.

1. **103, a crate's prize with an etching:** the name is cut ("Knights taken …") at 440x786 and 1886x959 though the card has room on both sides. Let the cream
   box grow to what its row needs, up to the card's inner width, on every size. If the longest name still doesn't fit on a small phone, smaller text first
   (never under 11 px). Check every etching's name, not only this one, and that the reveal's height and buttons don't move.
2. **105, Squads on a computer:** the Mercenary shop and "Knocked out" stand about 135 px left of the board's middle. Center both on the board at every window
   size. The round's black card is still open behind them: its countdown is cut in half by the shop, which shows the same time itself. The card shouldn't
   show while either window is open; when the shop is hidden during the wait, the card comes back in its place with the right time. Before changing it,
   read why it's there: the code's comments, `docs/areas/squads.md`, `docs/decisions/` and `docs/history/`. If Eric asked for either (the shop's place or the
   card staying up), stop and tell the director. On the phone, check that nothing changes.
3. **104, Daily Quests at 440 px:** "+1,500 XP" on the weekly quest is 1 to 2 px from the divider and the card's edge. At least 6 px on each side at every
   phone size: smaller text first. The other rewards' text keeps its size.

**Not to change:** the 1 v 1's page moving right at its start on a computer (two of Eric's rules meet there; he's asked later).

**Checks:** one focused check per fix added to an existing spec, each seen failing without its fix. Guard specs (`docs/rules/eric.md`) may gain lines but none
may change. All eight key sizes plus 440x786, 1886x959 and 1536x730, light and dark, looked at by eye.
**Languages 2** (claude/languages-2-base) is about to land and touches the same screens' words: keep to styles and small markup, and write no new text.
**Deliver:** the pushed sha, a PR body in `notes/pr-body-layout-fixes-13.md` on claude/director-notes (up to 40 lines), a decision note of about five lines, and one
before/after sheet on `stills/layout-fixes-13`. The director opens the PR.
