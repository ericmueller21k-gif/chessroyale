# The crate page, redesigned (Opus, high; item-builder lane; targeted lane)

**Eric, Dec 2,** on the director's mockup v2 (branch `stills/crate-page-mockup`: `crate2.html`, `mock2-closed.png`,
`mock2-common.png`): "I really like this version ... a really good design." His notes on it: drop the description line ("Secret agents,
pirates, ninjas ..."), drop "You have 8" (they know from the Crates tab), and bring everything up a little into the space that frees.
Earlier: the page should feel cool to open a crate on, not like an afterthought, and fit one phone screen with everything closed.
Build it in the app (`packages/app/src/screens/Crates.tsx`, the crate's page: `CratePage` and its sections) for every crate kind (series,
Mythic, boss crates, the Welcome Crate's page if it shares it):
- **Look:** a dark crate-room page in the crate's own color (the series crates' blue, each boss crate's own tint, Mythic's), a soft
  spotlight and faint rays behind the crate's real art, larger, with a glow and a few sparkles (cheap CSS, no new frame loop: Eric,
  Oct 14, simple beats flashy; frame rate measured once since it draws). The title. A gold "▶ Open · 1 key" button that stands out
  (greyed with its reason when it can't open, never hidden). No description line, no "You have N".
- **What's inside:** one row per tier in the crate (supply boxes or presents, and the Transcendent spin with its rainbow gem: use the
  game's real tier names and odds, never "Legendary" for that row), each with its gem in the tier color, its odds and item count.
  Tap a row and its items open beneath as a grid of tiles, each the item's own art and name, sorted by tier then name; tap a tile for
  the same item preview the page has today. Tap the row again to close.
- **Colors and purity:** a closed row at the bottom (this replaces Eric's Nov 27 "opens by default, remembers closing": now closed by
  default, its choice no longer stored).
- **Every section closes again whenever you leave the page** (Eric: "always reset when you get out of the page"). With everything
  closed it fits a 390×844 phone without scrolling (and 360×740 if it can; say if it can't); open tiers push the page down (that's fine).
- Light mode keeps the same dark crate room (it's a stage); the tabs above stay as the app's.
Another helper is fixing the crate opening's first frames on `claude/crate-open-start` (same file): keep your change to the page's
layout and sections, and merge origin/main in once that lands. Prove it: one focused check in the existing crates spec (closed on
arrival, a tier opens to tiles, a tile opens the preview, everything closed after leaving and coming back, no scroll at 390×844),
phone and computer; list changed checks old → new. One still per platform (closed) plus one with a tier open, on
`stills/crate-page-v2`. Branch `claude/crate-page-v2` from origin/main. Typecheck. Decision note (Eric's words). PR body to
`notes/pr-body.md`. Don't open PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`. American English. Report
in 4 lines.
