# Vote rounds: pawns pop up on their side, no walk back (Nov 28, 2026)

Eric, Nov 28: "When it brings back all the 100 pawns, it always lags... maybe it's just a reset... they just disappear from the center
and reappear at the bottom... stagger across like a second and a half."

The call: between pawn votes (50 v 50, Squads) the pawns stay in their zones through the result; the next vote draws each pawn anew on
its side (keyed by the vote), fading in with the page's own `vote-fade-in` (opacity only), yours first, the last in by
`VOTE_RESET.spreadMs` (1.5 s; `popMs` 0.3 s each) from the vote's start. No per-frame JS: a CSS animation delay per pawn, taken once
as it's drawn (negative if drawn again late). Reduced motion or animations off: all there at once. 1 v 1's vote has one round: unchanged.
