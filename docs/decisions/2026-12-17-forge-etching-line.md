# The Forge's reveal says what the etching counts (Dec 17, 2026)

Eric, Dec 17, on the Silver etching's reveal: "right underneath it, but after the box, just put centered... in one line... what it does. Like for this one, it would just say counts the number of knights captured while wearing this item or something."

- One line under the etching's row, centered: `etchingWhat` in `packages/core/src/scoresheets.ts`, one sentence per kind of count ("Counts the knights you take while wearing it."), at most 52 characters so it stays on one line on a 360 px phone (a unit test holds that).
- The call made: "while wearing it", not "this item", to keep the longest lines to one line on a phone.
- The extra line no longer fit a laptop's 768 px at the reveal's 1.5 zoom, so windows 740 to 820 px tall show it at 1.4; taller computer windows keep 1.5.
