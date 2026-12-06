## What changed

- **Eric's new standing rule (Dec 6):** on a really small phone (a window under 900 px wide and 650 px tall or less; 360 × 640 among the
  key sizes) we pick the easiest fix that makes sense. It's in `docs/rules/eric.md` (Guard: none, a sizing call) and
  `docs/decisions/2026-12-06-small-phones.md`.
- **A boss battle's result on a really small phone:** in end-screen.css's 650 px query, the boss's scale is capped so his body and the rows
  under his feet are at most 54 px tall (`--rd-kh` caps `--rd-kmax`; the Hidden Boss keeps his 1.25 as the upper bound). Your pawn is
  drawn at his scale, so the two shrink together. The row's width fit still keeps 16 px between them and the 16 px gutters.
- `docs/areas/bosses.md` updated.
- `e2e/hollow.spec.ts`: one comment reworded, with Eric's OK (since #1301 he plays the quiet move closest to no gain and skips only with no
  quiet move at all). No code or assertion in that file changed.

## What players see

On a 360 × 640 phone, a plain boss battle's result now fits on the screen down to Home. The boss and your pawn are drawn smaller there.
Taller screens are unchanged.

## Numbers (360 × 640, two quest rows, a win against Gingerbread)

- The last button's foot: **722 → 632** (the screen's 8 px foot ends at 640).
- Gingerbread's scale: 2.25 → 0.86. His box is 52 px tall (it was 137 at 2.25). Your pawn is still 3/4 of his body.
- Other key sizes, the last button's foot (unchanged): 390 × 844 783; 430 × 932 783; 768 × 1024 754; 900 × 700 659; 1366 × 768 723;
  1920 × 1080 1018. 1024 × 768 is at 783, 15 px past the window. That was already the case before this PR, it isn't a really small
  phone and it's left as is.

## Checks changed (old → new)

- `e2e/quests.spec.ts`, "a game that finishes quests…" (phone, 360 × 640 with two quest rows): it checked one 6 px gap, the rows' foot
  ≥ 50 px higher and Play again attached → the same, plus **the last button's foot ≤ 640** (its place in the page, scrolled or not).
- `e2e/hollow.spec.ts`: a comment only, no check changed. It's a guarded file (Hollow's rules in eric.md), and Eric OKed the comment change.
- No guard test of `docs/rules/eric.md` changed.

Proof: `npm run typecheck` passes; `npx playwright test e2e/quests.spec.ts --project phone -g "finishes quests"` passes (failed at 722
before the fix); key-sizes sheet of the boss battle result made at all eight sizes and checked by eye (untracked).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
