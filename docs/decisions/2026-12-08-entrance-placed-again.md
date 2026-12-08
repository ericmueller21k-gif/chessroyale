# A line said through his entrance is placed again once he stands (Dec 8, 2026)

Flake: `e2e/boss-side.spec.ts` "smudgy's words said through his entrance" (desktop, run 48059762553): the bubble's bottom 49.7 px over his head (limit 42).
**The game, not the test.** A frame-by-frame probe: his entrance drops him in from the air (frames up to 35 px over his rest), and the 100 ms
placement check took whichever frame it landed on (436 vs 456 px, the frames 70 ms long). At rest that place still fit (`stillFits` lets a kept
line sit up to 54 px over his head, for a crouch), so it floated 30 to 50 px over him for the rest of the line.
**Fix** (speech.tsx): a place taken while his figure's `data-anim` is `entrance` is placed again once it isn't, one move as he lands. Every boss,
no number per boss. Now 10.6 to 13.8 px at rest (his idle's 3 px bob).
