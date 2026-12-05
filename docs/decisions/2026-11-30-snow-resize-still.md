# The snowfall keeps its flakes through a resize (Nov 30, 2026)

Main run on 62cdbf9e was red on one flake: `e2e/town-street.spec.ts:309` (a pixel-ratio round trip, frames held: "your tag, pixel for
pixel as before"). Snow came on by date this morning, and `Snowfall.resize` scattered every flake again whenever the box's size
changed, so the tag's surroundings differed after 2x → 1x → 2x. The flakes now keep their places as shares of the box, all
`flakesMax` of them made once; a resize sets only how many are drawn. Players see no difference. Check: `town-sky.test.ts`, "a resize
and back draws the same flakes" (fails on the old code).
