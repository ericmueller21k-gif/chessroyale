# Chandy stops locking once his rifle is whole (Dec 5, 2026)

Eric, Dec 5 (solo Boss alone on his iPhone): "The Gator doesn't need to lock on once he's upgraded, and he keeps locking on to pieces.
So once the game sees he's got all of his upgrades, just stop locking on." And: "he doesn't need to say locked anymore in any other
quotes once he's upgraded all of his stuff."

- From his fifth upgrade (`rifleWhole`), every lock ends (`upgraded` clears them), the passive locks nothing, the Lock-on Shot's
  victim isn't locked and nothing steers his engine (`chandyBattle.steer`: null). A lock was only ever worth an upgrade, so there is
  nothing left for one to do.
- His meter's moves go on, the Lock-on Shot included: its aim's crosshair on the target is the shot itself, so it stays. The victim
  it will likely hit is still worked out (the God King's warning reads the aim), but not locked.
- Rules only (packages/chess/src/bosses/chandy.ts); the server has no copy of the locks. Guard: `chandy.test.ts`, "whole, he stops locking".
