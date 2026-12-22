# The battle's small layout fixes (Dec 22, 2026)

From the layout audit (findings 6 to 8, 21 to 23, 48). Eric: "why make boxes bigger instead of just making text smaller?"

- **The status line** says it in fewer words first, then 12 and 11 px. The box keeps its size. What's about you stays longest: your
  points and the reason they counted stay, and the crowd's move, which you see on the board, leaves first.
- **The raised sword** passes behind the clock on phones, and behind his words, which now stay where they were. They hopped with it, up
  to 110 px, over the Moves list.
- **A fallen champion's last words** cover neither the ⚡ he leaves you nor your pawn.
- **An upright tablet:** he and your pawn are as big as the strip's height allows, alone and in a raid (`bigScale`).
- **Short boss bars** (under 600 px): Timber's pieces, Grex's shots and Dash's Tick stand at the bar's foot, clear of the move and status.
- **The rage bar** stays, empty, after Chub & Chirp's and Smudgy's last ultimate (finding 48).
- **Two boards** side by side are "left" and "right"; stacked, "top" and "bottom".
- **Lists:** a computer's raid list has no average, and a party's list under 206 px wide has no rating.
- Finding 24 (the three columns from 1100 px) is left for its own PR. Until then a raid's status line in an 1100 px window (142 px of
  room) can still end in "…".
