The build painted each of the town's districts twice: in full, and at half size for the old renderer, which showed the small copies from a distance. That renderer went in #1986 and nothing has fetched them since. 10 files, +78/-241.

**What players see:** no difference. Each build makes and uploads 27 fewer files (1.11 MB), and the list of pictures the town reads is 19 KB shorter.
**What changed:** `scripts/bake-town.ts` makes the full pages only. The list (`manifest.ts`) is version 6: a picture is its file and its place there. `halfOf`, `aheadOf`, `districtsOf` and `districtFiles` went with the copies.

**Proof:** the same 18 walks on main's build and this one, every picture request logged: the whole town and every shop and home, day and night, phone and computer, a player's town and an admin's, the graphics lost and back, home, the tutorials. Both builds asked for the same pictures the same number of times. No small copy was asked for on either, and nothing was missing. The other 48 files are byte for byte the same.
**Tests:** typecheck; app, server and core unit tests; the town's load specs on phone and desktop.

**Changed checks (old → new)**
- town-bake: "the far copies" removed; the file, district and total checks no longer count them.
- town-baked: nine broken-list cases about far copies removed, two added (the old version 5; a picture with more than its place); "the least a loading card waits for" and "a town by district" removed with their code.
- town-doubled: each second-half district has a full page and a far copy → a full page.
- town-street-load, "home fetches …": the check that far copies are baked and never fetched removed.
- No guard in `docs/rules/eric.md` changed.

Lane: targeted. Decision: `docs/decisions/2026-12-31-far-copies-gone.md`.
