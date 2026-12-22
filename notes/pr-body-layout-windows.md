# Ten layout fixes: the walkthrough, windows, the shop, Home and the lobby

Layout audit findings 33, 34, 36, 37, 3 and 38 to 42, one commit each (41 has two). Light lane.

**What players see**
- **33:** on both tablets the walkthrough's light lands on its button on all 13 slides (up to 128 px off before, within 1 px now).
- **34:** "Tap anywhere to continue" goes under the walkthrough's box when the box is at the top, off the logo and the icons.
- **36:** "Squad Up"'s three pawns stay inside their frame in Daily Quests.
- **37:** the Weekly Cup window's two boxes are as wide as the buttons under them on a small phone.
- **3:** a window opened on a scrolled tablet across is on the screen (the frame's transform moved from the body to `<html>`).
- **38:** the shop's crates in a computer window under about 1280 px: three a row, then two, so no card covers another or cuts a price.
  Four and six a row stay where they fit. The "Locker" tab stays in line at 1024 px.
- **39:** the street on the Chess Town button runs to both sides, in both pictures and every sky, with no dark post where it repeats.
- **40:** new text in the 50 v 50 lobby: "Everyone here · teams come with the match" → "Teams come with the match", on one line.
- **41:** the shop's coin bar is as wide as the tabs under it. The gambling ring keeps its place at the bar's end.
- **42:** the pawn, or a drawn icon, fits its box in "Edit name & icon".

**Not in this PR: 35.** `claude/layout-pages` has the rule that fixes it (tried alone on main: it works). Close 35 when that merges.

**Checks changed** (`e2e/walkthrough.spec.ts`; none guards a rule in `docs/rules/eric.md`)
- New: "the light covers its button on every slide", one test per key size. On main's build both tablets fail (17.6 px and 128 px off).
- "the box is compact …": "Tap anywhere" above the box, always → above it at the bottom, under it at the top. The test's name says so.
- `packages/app/test/tablet-across.test.ts`: the 768 px height is set on the `body` rule → on the `:root` rule, where 3 moved it.

**Tests run here:** 33 to 37 and 3, before main was merged in: walkthrough.spec 25 passed; matching tablet, banner, sizes, quests and
events checks 17 passed. 38 to 42: home-layout, icon-editor, lobby-chat, crate-banner, champion-tab and five shop.spec tests: 69
passed, 14 skipped. home-art's unit tests and the typecheck pass. The full suite has not run. 3 and 38 to 42 have no new check.

**Stills:** `stills/layout-windows`, the eight key sizes and 1536 × 730, light and dark; the shop also at 1024 to 1280 px.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs1YvSvCahdwUymWHh
