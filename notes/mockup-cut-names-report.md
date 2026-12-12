# Cut names mockup: the helper's report (Dec 12, 00:34Z; session_01JuCWRuhV4wH1eBHYv6wcxq)
Code: claude/cut-names-mockup @ 459721c9 (packages/app/cut-names-mockup.html, src/dev/cut-names-mockup.tsx, one areas.json line; no
game code). /cut-names-mockup.html?case=1|10|32, ?at=<ms> freezes. Videos/sheets: stills/cut-names-mockup @ 4b11d0a5 (phone 390x844
and computer 1280x800, 1/10/32 out, with sound; key-sizes stacked-32, slash-32, stacked-10-you).
Sequence: banner/gavel/grid as today; tap 1.5 s; pawns fade one by one (move click each); names drop onto a brick-laid pile of slabs
(lit top edge, dark foot, team dot; yours gold); second tap; one angled stroke cuts every slab, text red, one red edge pulse, pile
shakes; upper-left halves fall left, lower-right fall right, fade.
Timing: drop 320 ms; 180 ms apart, a big cut shares 2.4 s (77 ms apart at 32). 32 out: slash 5.17 s, gone 6.07 s; 10: slash 4.39,
done 5.29; 1: slash 2.77, done 3.67. Fits today's 10 s break.
Reused: GavelPiece slam, judge-shake, doomed pulse, cut-now pawns, stroke like lv-slash; sounds gavel, move, gkSlash. CSS only.
Nothing shifts: verdict line reserved; pile room fixed (what's left, max 220 px).
Open: (1) short screens (360x640, 900x700): 2-3 rows, a 32 pile heaps, only top row readable: smaller pawn grid there, or accept.
(2) when you're out, CutOut replaces the names: where does the pile go? (3) phones cut names at ~9 chars (4 slabs a row).
(4) real build: start sounds from the animations' own clock (CSS began ~100 ms after render). (5) no PR yet.
