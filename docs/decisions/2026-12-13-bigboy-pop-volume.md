# Big Boy's blocks pop as loud as one (Dec 13, 2026)

**Eric (Dec 11):** "with 10, it gets quite loud because of the way the sound stacks ... whether it's 10 or 1, it should probably just
sound like whatever when like 1 pops."
**The cause:** each popping block's square played its own copy of `bigboyPoof` on the same frame, and identical copies started together
add up (10 blocks, about ten times as loud).
**The call:** the board's effects layer (`BossEffect.tsx` `BoardEffects`) plays one sound of a kind per frame, however many squares cue it
together. Every place Big Boy plays (solo, a raid, his tower floor) draws his blocks there. It holds for every boss's board effects:
identical sounds on one frame were never meant to stack.
