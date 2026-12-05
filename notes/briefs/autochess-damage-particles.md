# Brief: auto chess, the round's damage flies at the loser's pawn (Eric, Dec 5)

Model Opus, effort high (animation and timing). Branch `claude/autochess-hit-particles` from origin/main. Lane: targeted
(screens + an effect; no rules or scoring change). Read first: CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/writing.md`,
`docs/rules/eric.md`, `docs/areas/autochess.md` (if present), notes/RULES.md on branch claude/director-notes.

## Eric's words (Dec 5, with a screenshot of round 4's "You lose the round." panel)
"When the round ends like this… we want to have particles come out from each piece, like based on what color you are. So if
you're white, they'd be like white particles, and they should look like pretty nice and smooth. And what they do is they would
like launch out at kind of like different curve patterns, almost like… a slow, like kind of lob ish, and then like a sped up
faster, like straight or beeline at your pawn, and then they all like converge and… hit your pawn, but like not at the exact same
time, because… some pieces will be closer, further away… as it's saying that [you lose this round], the particles would… come out
of the piece and then fly at your piece. And when they hit it… we already have the jump animation for the pawns… just make it do
like a little hop… and then it shows a minus, like it's getting attacked, kind of like… when the God King gets attacked a bunch by
a boss, it shows a bunch of like negative numbers… if a pawn is like 1 health deducted from you, then maybe it's like 10 little
particles… or maybe it's like 5… we don't need to do like -0.2 for all of them… each piece's particles kind of hit at the same
time, but… different piece particles hit at different times. So… as those particles kind of converge on your guy, it would say
like a -1 or whatever."

## What to build
1. When a round ends in a loss, at the moment the result panel shows, each surviving piece of the WINNING side (not the king; the
   king fires only if it is the winner's only piece) sends a burst of small particles in that side's color (white pieces: white
   with a soft dark edge so they read on light squares; black: black/dark with a light edge). Smooth, round, soft.
2. Path: each particle launches in a slow lob on its own curve (spread angles, varied heights), then speeds up into a straight
   beeline at the losing side's player figure (the pawn or avatar beside "Lv" and HP: `Hopper` / the figure in the player row).
   Particles of one piece land close together; pieces farther away land later, so the hits come one piece after another.
3. Each piece's group landing: the figure does one hop (reuse the existing pawn hop, `autochess/hop.ts` and `components/Hopper.tsx`;
   do not write a new jump), and a "−N" pops off it in the God King's strike style (reuse `ks-hp` from KingAttack.tsx / GodKing.tsx).
   One number per piece, never fractions.
4. The numbers add up to the round's real damage (`RoundResult.damage`, economy.ts). The damage is the round's number plus 1 per 3
   pieces left, so it isn't one fixed amount per piece. **Call made for Eric (record it): split the damage across the winner's
   surviving pieces by piece value (pawn 1, knight/bishop 3, rook 5, queen 9; stars add nothing unless that's simpler to justify),
   whole numbers by largest remainder, every piece at least 1 if damage ≥ pieces; pieces that round to 0 still fire a few particles
   and show no number.** Particles per piece ∝ its share (about 5 per HP, at least 3, capped so a big board stays smooth on a phone).
   The HP bar drops by each piece's share as it lands, ending at the real HP (the bar's final value must not change).
5. Both directions: when you win, the same thing flies at the bot's figure (the bot loses HP too). A draw: nothing.
6. Reduced motion: no flight; the numbers pop and the bar drops.
7. "Next round" works as today. Tapping it mid-flight skips the rest (the HP shown is right either way).

## Constraints
- Simple beats flashy (CLAUDE.md): one canvas or a few absolutely-placed elements over the screen, transform/opacity only, no layout
  shift, nothing that moves the panel or the rows. Tunables (counts, timings, lob height, value table) in `packages/core/src/settings.ts`
  under AUTOCHESS. Whole effect about 1.2–2 s.
- Every key size (`node scripts/key-sizes.mjs`), phone first. Frame-by-frame with real taps (`npm run frames:boss`-style capture or a
  Playwright frame strip) at 390×844 and 1366×768. @perf only if you add a per-frame loop: `npx playwright test --grep @perf --project phone`
  for the autochess perf spec if one exists.
- Tests: a unit test for the split (sums to damage, value order, edge cases: one piece, king only, damage < pieces) and one focused
  check in the existing auto chess e2e spec (the numbers shown sum to the HP lost). Nothing else.
- Commits end ONLY with `Claude-Session: <your session URL>` (no Co-Authored-By). No model names in commits or PR text.
- Decision note `docs/decisions/2026-12-05-autochess-hit-particles.md`, about five lines. Update docs/areas for auto chess.

## Deliver
Push at each real step. At the end: a frame strip (about 8 frames) and a short GIF or video of one loss at 390×844 and one at 1366×768,
plus the key-size sheet at the hit moment, pushed to `claude/director-notes` under `notes/assets/autochess-hit-particles/`
(pull --rebase first). Write the PR body to `notes/briefs/autochess-hit-particles-pr.md` (what changed, player-visible changes,
changed checks old → new). Don't open the PR. Message the director (session_01JuCWRuPpvjpkJLcU3sM3cR) with send_message when done.
