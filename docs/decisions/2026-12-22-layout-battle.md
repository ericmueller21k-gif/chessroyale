# The battle's small layout fixes (Dec 22, 2026)

From the layout audit (findings 6 to 8, 21 to 23, 48). Eric: "why make boxes bigger instead of just making text smaller?"

- **The status line** says it in fewer words first, then 12 and 11 px.
- **The raised sword** passes behind the clock on phones, and behind his words, which stay in place.
- **A fallen champion's last words** cover neither the ⚡ he leaves you nor your pawn.
- **An upright tablet:** he and your pawn fill the strip's height, alone, in a raid and on two boards (`bigScale`).
- **Short boss bars** (under 600 px): Timber's pieces, Grex's shots and Dash's Tick stand at the bar's foot, clear of the move and status.
- **The rage bar** stays, empty, after Chub & Chirp's and Smudgy's last ultimate (finding 48).
- **A tablet on its side** drew every bubble's words at 6.7 px. They're 8 px now, and a tip that would reach the move list is in the
  subtitles' plain font at 11 px.
- **A short line in a phone's bar** broke in two rows while it typed on a current Chrome. Its box is a pixel wider.
- **Lists:** a computer's raid list has no average, and a party's list under 206 px wide has no rating.
- Finding 24 (the three columns from 1100 px) is left for its own PR. Until then an 1100 px window can cut a raid's status line.
