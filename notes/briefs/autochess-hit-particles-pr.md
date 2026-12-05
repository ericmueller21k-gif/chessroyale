## Auto chess: the round's damage flies at the loser's pawn (Eric, Dec 5)

Branch `claude/autochess-hit-particles`. Lane: targeted (screens and an effect; no rules or scoring change). Brief: `notes/briefs/autochess-damage-particles.md`.

### What changed
- As a won or lost round's result shows, each piece the winner has left (the king only when it stands alone) sends a burst of small round particles in its color. White pieces send white particles with a soft dark edge; black pieces send dark ones with a light edge.
- Each particle lobs up and out toward the pawn's side, using the real positions of the piece and the pawn. It hangs for a moment, then darts straight at the loser's pawn (yours or the bot's). The closest piece's burst lands first, at 0.85 s, and the rest follow, the farthest at most 0.6 s later.
- Every path stays inside the window. The lob's height and reach shrink, keeping their shape, until its control and hang points sit inside the window. A curve stays inside its points' hull, so the whole path does too.
- As each burst lands, the pawn does its usual hop (0.6 s, unless it is already in the air), that piece's "−N" pops in the God King's strike style (`ks-hp`), and the HP bar drops by it, ending at the real HP.
- The damage is split by piece value (pawn 1, knight and bishop 3, rook 5, queen 9) in whole numbers by largest remainder. When the damage is at least the number of pieces, every piece gets at least 1. A piece with a share of 0 still fires 3 particles and shows no number. This was a call made for Eric; see the decision note.
- Under reduced motion nothing flies; the numbers pop and the bar drops at the same times. "Next round" works mid-flight: it clears the particles, and the next round shows the real HP. A draw sends nothing.
- Code: `packages/app/src/autochess/hit.ts` (pure: who fires, the split, paths and keyframes), `components/AcHits.tsx` (one fixed layer that takes no taps; each particle is one `Element.animate` of its transform and opacity, with no per-frame script), and `HopPawn` gets a `kick` handle. Tunables: `AUTOCHESS.hit`. `e2e/areas.json` places `AcHits.tsx` in auto chess.
- Docs: `docs/decisions/2026-12-05-autochess-hit-particles.md` and `docs/areas/autochess.md`.

### What players see
- After every won or lost round, particles fly from the winner's pieces to the loser's pawn, which hops as "−N"s pop off it, while the HP bar counts down.
- For about the first second of the result, the loser's HP bar shows the HP before the round, then drops piece by piece to the real HP.

### Checks changed (old → new)
- `e2e/autochess.spec.ts`, "a fight plays to a result, HP changes by the rule…": it read both HP bars once as the result showed. Now it waits (`expect.poll`) for them to reach the HP the rule gives. The expected values are the same.
- `e2e/autochess.spec.ts`, "a side that starts the fight with only its king loses at once…": `hp(you)` was read once as `24 - lost`; now it is polled until it gets there. Added: every "−N" is recorded as it is put on (a MutationObserver). They must be whole numbers, add up to the HP lost, and the bar must show 24 less the running total as each one pops.
- New unit test `packages/app/test/autochess-hit.test.ts`. It covers the split (adds up, keeps value order, at least 1 each when there's enough damage, one piece, king alone, less damage than pieces), the particle counts, the order of the landings, and the launch toward the pawn's side. It also checks that every sampled point and keyframe of every path stays inside the window at every key size (read from `scripts/key-sizes.mjs`) for pieces and pawns across the window, edges included. With the clamps removed, that test fails.
- No check was removed. No guard test from `docs/rules/eric.md` was touched.

### Tests run
- `npm run typecheck`, the auto chess unit tests (15 files, 223 tests), core (545), and both changed e2e tests on the phone project: all pass.
- Reduced motion and a "Next round" tap mid-flight were checked in a browser: no errors, and the HP is right in both.
- No `@perf` run: there is no frame loop; the particles are compositor animations of transform and opacity.

### Stills (`notes/assets/autochess-hit-particles/` on `claude/director-notes`)
- `strip-390.png` and `strip-1366.png`: 8 frames, 180 ms apart, of a lost round with 9 enemy pieces and 4 damage.
- `loss-390.gif` and `loss-1366.gif`: the same moment as GIFs.
- `key-sizes-hit.png` and `key-sizes-flight.png`: every key size at the first hit and mid-flight. `key-sizes-report.txt`: at every size, no particle outside the window and no sideways scroll.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtnpGd3k7h5adsy1Jp
