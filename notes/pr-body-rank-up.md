## The rank-up moment on the end page (Eric, Dec 16)

**What changed**
- **A division up within a tier** (Gold III → Gold II): the bar flashes as before, and the new emblem bounces once.
- **A new tier** (Gold → Paragon, Radiant I → Pearlescent, Pearlescent → Transcendent):
  - The bar fills, then holds for `END_SCREEN.rankUpWaitMs` (500 ms).
  - Then `RankUp` opens over the page: the game's blue window on a dimmed layer.
  - Light comes in from every side in the new tier's color and builds on the old emblem until it's all light. Then it bursts out, and the new emblem and its name appear.
  - The end page under it doesn't move. When it closes, the page goes on to XP with the new rank.
- **How it's built:**
  - The light reuses the crate opening's masks (moved to `crate-open/masks.ts`) and their plus-lighter blend.
  - It uses CSS animations, transform and opacity only.
  - It lives in `EndRewards`, so 1 v 1, 50 v 50 and Squads all get it.
  - A demotion is unchanged.
  - Skip, reduced motion and a remount show the new rank at once and never open the window.
- New scenes: `duel-division-up`, `duel-tier-up`, `duel-top-up`.
- Docs: `docs/decisions/2026-12-16-rank-up-moment.md`, `docs/areas/ranked.md`. `e2e/areas.json` places RankUp.tsx under Ranked 1 v 1.

**What players see**
A new tier opens a "RANK UP!" window. A tap jumps to the new rank. After that, a tap or "▶ Done" goes back to the end page. Done stays greyed until the new rank is out.

**Lane:** targeted. The settings change (END_SCREEN) makes CI run every spec. Videos and key-size sheets (peak and end, light and dark) are on branch `stills/rank-up`; the director checked them and sent them to Eric.

**Checks:** none changed or removed, and no guard test touched. Added:
- `ranked-tiers.spec.ts`, "a new tier opens the rank-up…":
  - a division up only bounces and opens nothing;
  - a tier up opens over the page without moving it, then closes back to it;
  - reduced motion shows the new rank with no window.
- `perf.spec.ts` @perf, "the rank-up on a slow phone": p95 16.7 ms, 0 of 235 frames dropped at 4× CPU slowdown.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
