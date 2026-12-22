# The walkthrough's light lands on its button on tablets, and four window fixes

Layout audit findings 33, 34, 36, 37 and 3. Light lane; `Walkthrough.tsx` changes how it measures, nothing else.

**What players see**
- **33:** on both tablets the welcome walkthrough's light lands on the button its words are about, on all 13 slides. It was up to 128 px off
  on a tablet across and 23 px off on an upright one. It is within 1 px now.
- **34:** "Tap anywhere to continue" goes under the walkthrough's box when the box is at the top, so it is off the logo and the icons. When
  the box is at the bottom, the line stays above it.
- **36:** "Squad Up"'s three pawns stay inside their frame in Daily Quests.
- **37:** the Weekly Cup window's two boxes are as wide as the buttons under them on a small phone.
- **3:** a window opened on a scrolled tablet across is on the screen. The frame's transform moved from the body to `<html>` (six CSS lines).
  Fifteen screens measured there before and after: nothing else moved.
- No new text.

**Not in this PR: 35** (the friends and chat column stays bright beside the locker's windows). `claude/layout-pages` already has the rule
that fixes it. That rule was tried alone on main: every locker preview and both delete questions dim the column and block its clicks, at
the four sizes with that column. Close 35 when `claude/layout-pages` merges.

**Checks changed** (`e2e/walkthrough.spec.ts`; none guards a rule in `docs/rules/eric.md`)
- New: "the light covers its button on every slide", one test per key size. On main's build both tablets fail (17.6 px and 128 px off).
- "the box is compact …": "Tap anywhere" above the box, always → above it at the bottom, under it at the top. The test's name says so.

**Tests run here:** walkthrough.spec 25 passed, 11 skipped (each window size runs once). The tablet, banner, sizes, quests and events checks
that match: 17 passed, 9 skipped. Typecheck clean. The full suite has not run. Point 3 has no e2e check of its own.

**Stills:** `stills/layout-windows`, the eight key sizes and 1536 × 730, light and dark.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs1YvSvCahdwUymWHh
