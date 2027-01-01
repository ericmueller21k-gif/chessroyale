# The town's half-size pictures are no longer made (Dec 31, 2026)

The build painted every district's pictures twice: once in full, and once at half size (`far.<district>`), for the town's old renderer, which
loaded the town by district and showed the small copies from a distance. That renderer went in #1986. The world engine loads the whole town
once, in full, so nothing fetched the small copies: 27 files, 1.11 MB, made and uploaded with every build.

**What changed:** the bake makes the full pages only, and the manifest is version 6: a picture is its file and its place there. The 48 other
files are byte for byte the same. `aheadOf`, `districtsOf`, `districtFiles` and `halfOf` went with the copies.

**Players see no difference.** To load the town by district again one day, bring the copies back from this commit's parent.
