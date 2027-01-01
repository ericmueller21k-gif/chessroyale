## What changed
- The bench's "Try an extra check" has a third check, Openings: three positions by name, the next three moves of each for both sides. An unknown move is put right and play goes on.
- Your own openings first, then popular ones (`packages/chess/data/opening-check.json`, built by `build-opening-check.ts`).
- Bench choices: your own or popular, 1 to 3 moves, both sides or yours, 5 s, 8 s or 15 then 8, name first or after.
- The table shows each side's hits and the sum against a 1400 and an 1800 who never learned the lines.
- The check card keeps its name on one line and room for two lines of words, so nothing in it moves.
## What players see
Nothing. Only admins on `/bench`, and the scene `duel-check-openings`.
## Checks
- New: `checks-openings.test.ts` (6), more in `checks-run.test.ts`, an openings test in `extra-checks.spec.ts`.
- Changed: only the `game()` helper in `checks-run.test.ts`, which now takes the openings kind and settings. No check removed or loosened.
- Lane: targeted. Specs: extra-checks, bench.
## Decision
`docs/decisions/2027-01-01-opening-check.md`; area page `docs/areas/ranked.md`.
