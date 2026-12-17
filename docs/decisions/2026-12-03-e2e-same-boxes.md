# e2e: layout boxes compared to 0.1 px with one helper (Dec 3, 2026)

Twice on Dec 2-3 a spec failed with nothing moved (xp.spec, #1173; profile.spec, #1184): exact equality on fractional boxes. The fix
of the cause: `expectSameBoxes(actual, expected, message?)` in `e2e/helpers.ts` (each number within 0.05 px, as `toBeCloseTo(v, 1)`; the
rest exact; a miss fails as `toEqual` with the whole diff), used by every e2e check that compared boxes exactly. Producers that rounded
to 0.1 px for those checks no longer round (two values either side of a rounding edge differed by 0.1). Checks that round to whole
pixels, and integer or text checks, are unchanged.
