# The God King's "plays a move" banner shifts the whole page on a computer. Opus, high (layout, animation). About 1 h

Eric, Dec 2, with two screenshots (a computer, about 2000 px wide, a solo boss (Chandy) from the town): when the God King plays a move
(the big tilted "Bd5" banner with his portrait over the board), **everything shifts**: the left menu moves right (its logo from x≈5 to
x≈165, its column wider), the board and the God King's dock move, his cape goes off the screen on the right, the move list shrinks and
gets a scrollbar. "It's like very noticeable ... really annoying." Eric's standing rule: nothing shifts (docs/rules/eric.md).
Find the cause (likely the tilted banner overflowing the page's width, so the page grows a horizontal scroll or scrollbar and the
centered layout re-centers; or the banner's container joining the layout instead of floating over it). Fix it at the cause (the banner
clipped inside its own fixed layer: `position: fixed; inset: 0; overflow: hidden; pointer-events: none`, or `overflow-x: clip` on the
page) so nothing outside the banner moves, on a computer and a phone, light and dark. Check every banner that tilts or slides (the God
King's play-move and strike, boss ult banners, cut-ins). Read `.claude/LESSONS.md`, `docs/areas/god-king.md`, `docs/rules/eric.md`.
Proof: `npm run frames:boss` frame by frame, and one e2e check in the God King's existing spec: the left menu's, the board's and the
dock's boxes are identical before and during the banner (and no page scrollbar appears). Branch `claude/gk-banner-no-shift` from main.
Stills: one computer still mid-banner on `stills/gk-banner-no-shift`. Push `notes/pr-body.md` (lane: targeted; checks changed old → new);
four-line report. Don't open a PR or wait on CI. Commits end only with `Claude-Session: <your session URL>`.
