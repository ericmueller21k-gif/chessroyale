# The second walk's fixes (Dec 26, 2026)

Found by walking every mode as a new player. The director's brief; the calls made while building it:

- **The first vote's hint is "Cuts halve scores. This vote doesn't."** The brief's longer line needs 348 px on a phone (a 320 px one has
  292) and 377 on a computer, where the column has 236.
- **AVG counts this stage's moves alone.** The state keeps what a cut left of a score (`stageKept`), so the average can leave it out.
- **A seat a bot took over reads as a bot's own everywhere in a match**, and a teammate's line by their pick now has the robot too. A long
  name is cut with "…" there before the robot, the pick or Copy.
- **The computer's standings:** the rating is 11 px with a smaller flame, and an average of six characters is 10 px. No column moved.
