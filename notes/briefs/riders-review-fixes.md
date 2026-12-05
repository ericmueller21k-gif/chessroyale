# #1277 review fixes (Opus, high)

Branch `claude/boss-crate-riders` (PR #1277, head db7f8718): push to it; merge main in if needed (no rebase, no force-push).
The review: `notes/review-boss-crate-riders.md` on `claude/director-notes` (read it first; every finding has file:line and the fix).

Fix in this PR:
- **M1** (the `miss` tease rests with the line on the rider's border): keep the near miss on the winner's tile (`short = edge - 0.12`,
  creep from `edge - 0.3`, or what reads best), plus the check in `crate-open.test.ts` that the whole line ends on the winner's visible
  tile for every tease. Director's call: the line never touches the rider when a box is granted (Eric's "stops short" means short of it).
  The rider landing's tip-over from the new spot must still read as a tease until its last move.
- **m1** the boss's ride as a decoy on a Transcendent strip and in What's inside: only in the exclusive colors.
- **m2** `cleanLook`: an exclusive color only on a boss ride's `color`; `color2` from `ITEM_COLORS` only; the two test lines.
- **m3** the internal handbook text from `EXCLUSIVE_COLORS`, plus the rider landing half-sentence; `npm run handbook:internal`.
- **m4** the decision note, `shop.md`, `ROADMAP.md:435`: match the code (five colors, no Beta change against main).
- **m5** (director's call, Eric can override): rider tiles show the pawn on the ride (the mockup's row B, `pawn: true`) for all five,
  so the flat three (Magic Carpet, Skateboard, Robo Vac) read as rides, not bars, and every rider tile looks alike.
- **m6** one 220 ms settle, exported from `timeline.ts`.

Tests: typecheck; the crates, crate-open, weekly-cup and handbook tests; `e2e/crate-banner.spec.ts` and `e2e/shop.spec.ts`. Frame by frame:
the `miss` tease and the `miss` rider landing side by side, plus the key-sizes sheet for the rider tile with the pawn; push the GIF and
sheet to `claude/director-notes` under `notes/assets/boss-crate-riders/review-fix/`. Commit messages end only with
`Claude-Session: <your session URL>`. Report: the head, what changed per finding, the checks changed (old → new).
