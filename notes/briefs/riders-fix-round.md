# #1277 fix round: the rider landing plays like a tease, and the Weekly Cup loses the five riders

Model Opus, effort **high** (animation, plus one small prize-table change). Branch `claude/boss-crate-riders` (PR #1277): check it out
from origin and push to it; merge main in if needed (no rebase, no force-push).

## Eric, Dec 5
1. "One issue with the landing one is that it actually looks unique. So when it lands, it should actually have most of the same animation
   as the 2 misses, and then it instead at the last second hits it." A rider landing must look like a tease until the last moment: the
   strip slows into the rider tile and teeters on its edge exactly as the teases do (reuse `tease.ts` paths), then lands on it instead of
   leaving. A player can't tell a win from a tease until it lands. Keep the existing fill and reveal after the landing (a separate job,
   `notes/briefs/epic-landing.md`, makes that moment bigger later).
2. The five crate riders leave the Weekly Cup's ride prize (Eric: riders come "only from a boss crate"; the build helper flagged it in
   `docs/decisions/2026-12-05-boss-crate-riders.md`). Find the Cup's prize pool, drop `CRATE_RIDES`, and update its tests and the decision note.

## Already done by the director on the branch (5e6aa01b)
All five exclusive colors are in (Pearl, Rainbow, Gold Leaf, Aurora, Galaxy).

## Tests
Typecheck; the core, app and server unit tests you touch; `e2e/crate-banner.spec.ts` and `e2e/shop.spec.ts`. Watch the rider landing and
one tease frame by frame side by side (the preview page `crate-open-preview.html?look=boss`), and push one GIF of each to
`claude/director-notes` under `notes/assets/boss-crate-riders/fix/`. Add one line per changed check to the PR body notes in your report.

Commit messages end only with `Claude-Session: <your session URL>`. Report: the head, what changed, the checks changed (old → new).
