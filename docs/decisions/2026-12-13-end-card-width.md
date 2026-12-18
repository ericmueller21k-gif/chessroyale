# The Last Stand card is the end screen's box width (Dec 13)

**Eric, Dec 13** (a boss Victory screen on a computer): "It needs to be the same width as the other bar or the other containers
here, just like that's our normal rule."

**What changed.** The Last Stand card (`.ls-card`, styles.css) was 100% of its column up to 440 px, wider than the XP card, the
coins and the QUESTS box. It now takes `min(var(--es-col, 340px), 100%)`, the same variable those boxes already use (end-screen.css),
with `box-sizing: border-box` so its border sits inside that width. I reused `--es-col` instead of adding a new property: all four
boxes already read it, so they can't drift apart.

**Calls made.**
- No new custom property; `--es-col` is the shared one (see above).
- The Last Stand test in `e2e/formats.spec.ts` now also runs on the computer project, so the edge check runs at both sizes. It is the
  longest test of that file (8 minutes), so a computer run costs CI time; drop the `desktop` line from its skip if that is too much.
- Only the Results screen shows the card; no other screen changed.
- The sheet had no end page with a Last Stand, so I added a scene for it: `boss-win-stand` ("Boss Battle: end page, a win with a Last Stand"),
  which is `boss-win` with a fixed Last Stand card (`bossWinStand` in scene-views.tsx).

**Checks.** The Last Stand test passes on the phone and computer with the fix, and fails on the old CSS (the edge check, 440 px vs 340 px).
The sheet (`--scene boss-win-stand`) shows the card at the coins' and QUESTS box's width in all nine key sizes.

**Rule.** `docs/rules/eric.md`, "Every screen": the end screen's boxes share one width. Guard: the Last Stand test's edge check.
