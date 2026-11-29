# The bake files Chess Town by district, with half-size far copies (Nov 29, 2026)

Eric: "we're trying to make it could last years." Phase 4, job B ([the plan](../ideas/town-districts.md)); the app loads as before.

- **Now:** the plan names 12 districts. The bake files each picture under the one district that draws it, and writes each
  district's pictures again at half size. Manifest v4.
- **My calls:** what several districts draw is `common`'s, so a district's files and `common`'s are all it draws. A far copy is one
  file a district, not one a group: a file costs a slowed phone about 10 ms. Home's list by district (`aheadOf`) waits for job C.
- **Measured (a player's town):** 48 → 66 files, 1.22 MB as before; its start, `common` and the rest from afar: 36 files, 6.2 of
  14.3 M pixels.
