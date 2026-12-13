## The Stranger's lines (Eric, Dec 13)

- Greeting and farewell have five pairs each, one per meeting: `strangerMeeting(floor)` = floor / 10, 1st at floor 10 up to the 5th at
  floor 50; from floor 60 on he keeps the 5th set. The first pair of each is the Nov 27 line, unchanged.
- Gravity Well: the music's gain drops to half (`BOSS_POWERS.stranger.wellMusicDip`, 300 ms) while his scene plays, and comes back
  (600 ms) when it unmounts.

## Player-visible changes

- His lines change on each meeting (floors 10 to 50, then the 5th set).
- Music is quieter during Gravity Well's scene.

## Checks changed

- `tower-floor.test.ts`: the floor and farewell line checks now read the sets (no removed checks).
- New: `stranger-meetings.test.ts` (meeting counts and set sizes), `music-dip.test.ts` (dip, second dip, undip, no bus).

## Open for Eric

- `tower-floor.test.ts` keeps its 48-character cap on his lines. Eric's second-meeting line "No matter. I learned a new trick since our last
  fight." is 54 characters, so that guard fails. I did not change the guard or the line. Needs Eric's OK.

## Not run here

- Key-size sheet and frame check for the Gravity Well dip: not done (audio only, no screen change).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
