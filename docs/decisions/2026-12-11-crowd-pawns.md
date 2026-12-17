# The vote screen's pawns are drawn once for all the votes (Dec 11, 2026)

Why: each vote rebuilt all 100 dressed pawns (keyed by the vote), which took a slowed phone (4x CPU) 260 to 570 ms as a vote opened.
Eric's rules: "Load first, then show" and "Simple beats flashy" (Oct 14).
The call: each pawn is keyed by its player. As a vote opens, a pawn is on its side at once (it glides only with `.in`), and its pop
starts again under a twin animation name (`fresh-b`) every other vote. Its art is kept as one element, and looks stay the same objects.
The walk-back record in `e2e/votes.spec.ts` starts over with each vote shown, as each vote's pawns used to be new elements.
