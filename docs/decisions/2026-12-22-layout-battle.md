# The battle's small layout fixes (Dec 22, 2026)

From the layout audit (findings 6, 7, 21 to 23). Eric: "why make boxes bigger instead of just making text smaller?"

- **The status line** is never cut: fewer words first, then 12 and 11 px, then its second part is left out. The box keeps its size.
  Only a very long player name still ends in "…".
- **The raised sword** passes behind the clock on phones. He stays in front of the panel under it.
- **Two boards** side by side are "left" and "right"; stacked, "top" and "bottom".
- **Lists:** a computer's raid list has no average, and a party's list under 206 px wide has no rating.
- **His words** no longer jump left as a new screen comes.
- Finding 24 (the three columns from 1100 px) is left for its own PR: 50 v 50 and Squads share the same width.
- **Second part.** A fallen champion's last words cover neither the ⚡ he leaves you nor your pawn. While he raises his sword his
  words stay where they were and it passes behind them; before, they hopped with it, up to 110 px, over the Moves list.
- **Short boss bars** (under 600 px): Timber's pieces (28 px, 23 px on the two narrowest), Grex's shots and Dash's Tick stand at the
  bar's foot, clear of the move and the status.
