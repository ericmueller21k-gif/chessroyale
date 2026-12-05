# Chandy on screen after Eric's Dec 5 playtest

Eric, Dec 5 (solo Boss alone, iPhone; stills on claude/director-notes, notes/assets/eric-dec5/):

- *"He said upgrade online, even though he already had all of his upgrades."* Every move of his meter's (scatter shot, beam, shields,
  rapid fire, the Lock-on Shot's aim and its shot) used the kit's `power` lines, the upgrade window's. They now say their own,
  `CHANDY_SHOT_LINES` ("Try this one.", "Weapons free.", "Watch this."; placeholders in his voice, like the rest); `power` is the upgrade's
  alone. No lock comes once he's whole (2026-12-05-chandy-whole-stops-locking.md), so "Locked." stops with it.
- *"Every time he locks on, he jumps down on the board ... it gets a little repetitive."* The lock's moment plays his `point` where he
  stands (`pm-stay`): in a phone's bar (its point ends pointing down at the board) and beside the board on a computer, as before there.
  His meter's moves keep the jump.
- *"His gun ... seems to revert to the original gun ... right before he makes a decision."* The cause was shared: a loop a character has
  no drawing for (his `thinking`, `smug`, `victory`) fell back to the plain `idle`, not the kit's own (`idle_s5`). `showing` now falls
  back to the kit's idle, so a staged or powered figure stays as it is in every loop, every boss; and a phone's cast ends in that idle
  too. Guard: chandy-wired.test.ts, every beat and loop at every stage, bar and side.
- *"Look at how he gets squished there."* The phone's caster box is 72:94 for everyone, and his frame is 174:126 (room for the rifle), so
  he was drawn at about half his width. Call: a kit can opt into `castFit` (Chandy now): its own frame's shape at its bar's size, whole
  over the board's top, on the side away from the middle of what it acts on, mirrored to face it (`casterSide`). His bar's size keeps
  his size against the board the same as the bar he jumps from. Job G (every boss, every size) can turn `castFit` on for each boss and
  drop the per-boss `.pm-by-*` boxes.
