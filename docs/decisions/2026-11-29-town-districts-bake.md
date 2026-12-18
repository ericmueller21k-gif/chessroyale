# The bake files Chess Town by district, with half-size far copies (Nov 29, 2026)

Eric: "we're trying to make it could last years." Phase 4, job B ([the plan](../ideas/town-districts.md)); the app loads as before.

- **Now:** 12 districts in the plan. Each one's pictures are one full page, and again at half size on a far copy. Manifest v4.
  Adding a building changes its district's file and no other.
- **Calls:** a page a district, not a home's or a row's (the director's: a file costs a slowed phone about 10 ms). What several
  districts draw is `common`'s. Home's list by district waits for job C.
- **Measured (a player's town, main → now, in turn):** 48 → 36 files, 1.22 → 1.26 MB; slowed phone: fetching and decoding
  0.65 → 0.58 s, tap to first frame 3.7 → 3.6 s (ranges overlap): no slower.
