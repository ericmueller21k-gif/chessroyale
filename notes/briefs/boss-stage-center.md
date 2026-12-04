# Boss select: every boss centered on its platform at every size, and nothing overlapping (Eric, Dec 4)

Eric, Dec 4, with three screenshots of hunchess.com/boss: "Another bug, another day... we need to go through every fucking screen size
and make sure that these bosses are standing in the center. I mean, this is just ridiculous."

What the shots show:
1. Wrangler stands left of his platform's middle; his green "beaten" ribbon peeks out from under his feet.
2. Dash at a wide window (about 1477 px): his feet are near the middle, with the ribbon at the platform's left.
3. A computer window about 890 px wide (side menu and chat open), where the tiles go to 4 rows of 6:
   - START covers the boss's difficulty row ("MEDIUM" and its arrows);
   - the stage crowds under the tiles.

Causes already read in packages/app/src/components/BossStage.tsx placeOnStage():
- **Feet:** a boss's feet are taken as `ch.foot[0]`, which for many drawings isn't between the feet. Only Big Boy has a hand override
  (STAGE_FOOT_X). That is the cause that keeps coming back, one boss at a time.
  - Fix: work out every boss's feet middle from its own idle frame (the opaque pixels in its bottom rows at foot[1]; props left out as the
    height already does). Drop the hand table.
- **Wide figures:** a wide figure (Wrangler's lasso, props) is clamped to stay on the stage by SLIDING it (the `Math.max(-x0*px, Math.min(100-(x1+1)*px, ...))`),
  which moves its feet off the middle.
  - Fix: keep the feet on FOOT_AT always, and size the figure so both sides fit (px capped by FOOT_AT/(footX-x0) and
    (100-FOOT_AT)/(x1+1-footX)).
- **Overlap:** the overlap at mid widths is a layout bug in BossSelect.tsx and styles.css (.bs-*). Find why START can sit over the difficulty row and fix it so it cannot at any size.
  - Containers keep their size and place (Eric's rule).
  - No page scroll (boss-select.spec's existing checks).

Proof (targeted lane, boss lane rules for visuals):
- One focused check in e2e/boss-select.spec.ts: for EVERY boss, at a sweep of sizes, the feet middle is within 2 px of the platform's middle, and START doesn't overlap the difficulty row or the stage.
  - Phone sizes: 360x640, 390x844, 428x746.
  - Computer sizes: 1024x768, 1280x800, 1366x768, 1536x864, 1920x1080.
  - Plus a window around 900 px wide with the side menu and chat.
- Stills for Eric:
  - one sheet of every boss on its platform at 390 px;
  - a full screen at about 900 px and at 1536 px, with Wrangler picked.
- Eric's guard tests in boss-select.spec (Big Boy centered, Oct 25; sizes, Nov 12; two rows, Nov 2) must still pass unchanged.
- The PR lists any check changed.

Effort high (rendering and layout). Opus. Lessons: .claude/LESSONS.md; docs/areas/ (the boss select's page).
