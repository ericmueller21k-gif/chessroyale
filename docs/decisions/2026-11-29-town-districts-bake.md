# The bake files Chess Town by district, with half-size far copies (Nov 29, 2026)

Eric: "we're trying to make it could last years." Phase 4, job B ([the plan](../ideas/town-districts.md)); the app loads as before.

- **Now:** the plan names 12 districts (three across, four up). The bake files each picture under the one district that draws it and
  writes each district's pages again at half size. Manifest v4.
- **My calls:** a picture two districts draw is `common`'s (one group, `shared`), so a district's files and `common`'s are all it
  draws. `common` has no far copy: its pages are always held. Home still fetches every page; its list by district (`aheadOf`,
  tested) is for job C.
- **Measured:** a player's town 48 → 66 files, 1.22 MB as before. Its start, `common` and the rest from afar: 6.2 of 14.3 M pixels,
  0.95 MB (a far copy is a quarter of the pixels, about 60% of the bytes).
