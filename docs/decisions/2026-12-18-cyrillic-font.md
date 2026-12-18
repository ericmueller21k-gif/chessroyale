# Russian draws in an Archivo-sized Cyrillic font (Dec 18, 2026)

Archivo and Archivo Black have no Cyrillic, so Russian fell back to the system font, whose lines are taller and letters wider: the
languages guard failed 82 Russian texts, 75 of them for height alone. The director's call was to keep the guard measuring what players
see and to fix it with a font.

**What:** Roboto Flex (SIL Open Font License 1.1) is added to the `Archivo` and `Archivo Black` families with `unicode-range`
U+0400-045F, U+0490-0491, so the browser fetches it only when a page shows Cyrillic. English pages fetch nothing new (checked).

**Why Roboto Flex:** of ten free Cyrillic faces measured, it was the closest to Archivo's widths (within 1.5% at weights 400 to 700)
and its width axis reaches Archivo Black's. `scripts/build-cyrillic-font.py` solves the width at each weight so its Latin is as wide
as Archivo's, sets the lowercase and capital heights to Archivo's, and cuts to Cyrillic: a 22 KB variable font (weights 100 to 900)
and a 6 KB static one for Archivo Black (weight 1000, width 145.8).

**Line height:** `ascent-override: 87.8%`, `descent-override: 21%` and `line-gap-override: 0%` are Archivo's own metrics, so Russian
lines are as tall as English ones (no `size-adjust`: the widths are solved in the font itself).

**Result:** the guard's Russian misses go from 82 to 8, all of them word length for the translator.
