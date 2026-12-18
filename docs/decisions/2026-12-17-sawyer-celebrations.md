# Sawyer's own hurt and victory (Dec 17, 2026)

Eric, Dec 17: every boss should have its own celebrations on the end screens. The audit found Sawyer standing idle when hurt and
revving his entrance when he wins, with no victory loop.

- **Hurt:** his saw kicks back in his hands and chokes, smoke off the motor, then he settles into his idle (new sound `sawyerKick`).
- **Victory:** a crouch, a spring with the saw thrust high (`sawyerCheer`, two revs), a landing (his `hop`), a rev overhead in a rain of
  sawdust; then `victoryLoop` holds the saw high, buzzing, silent so the end screen doesn't keep revving.
- **Calls:** both are drawn from his existing `pose()`, in his frame and inside his old rest reach. The saw held high stays as far left
  as his idle's blade, since his phone bar draws him mirrored, so his bar and side numbers don't change.
