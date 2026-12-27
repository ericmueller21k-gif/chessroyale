# The 50 v 50 tutorial shows that your rank comes from your picks, not from which team wins (Eric, Dec 27)

Read `rules-common.md`, `tutorial-common.md`, `notes/tutorial/crowd.md`, CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/writing.md`, `docs/areas/tutorial.md`.
Branch `claude/crowd-rank-example` from main. Tutorials are admins only.

**Eric's words:** "I don't know if in the 50 verse 50 tutorial it does a good job explaining, which it should explain, that your rank is determined not by the
outcome of the game, but determined by how strong your moves play. So maybe we can keep the tutorial as is, but maybe it shows like as an example ... it
should show like a few players and be like, notice like these players, despite being on the losing team, all gained points because they like played well, or
however it's determined, and just explain it a little bit more. I think that's important."

**How it really works (`packages/core/src/mode-ranks.ts`; the lines must stay true to it):** you're compared with every other real player in the match, both
teams together: 70% where you finished, 30% your points a move. The team's result matters only to those still in at the end (the winning side's are placed
first). 1st never loses RP, last never gains any. So never write that the result counts for nothing; "how well you pick and how long you last" is true.

**Build, after the podium (`tutorial/crowd/index.tsx`, steps `podium`, `xp`, `rank`); the rest of the tutorial stays as it is:**
1. A small example on the end screen: about four players of this very game, each with their pawn, name, team, place and rank points: three from Black (the
   losing team) who gained, one of them the last one left, and one from White (the winning team) who was cut early and lost points. The points are worked out
   by the real code (`crowdRankOf`) from this game's places and points a move, every player settled at the same rank; never typed in. Pick rows whose
   gain or loss is plain. Marked as an example, since the match was practice.
2. Lines, short, one idea each, about: "Your rank doesn't come from which team wins." is NOT exact enough; start from these and make them better:
   - "Your rank comes from how well you pick and how long you last, compared with everybody in the match."
   - "These three were on the losing team, and they all gained points because they picked well."
   - "This one was on the winning team, but got cut early and lost points."
   Then "This one was only practice…". Drop or reword `tutorial.crowd.rank` so nothing is said twice. Three or four taps in all.
3. Look for the place that already draws such rows (the results' player list, `LeaderboardSheet`, `Standing`, the RP colors on the end page) and reuse it. Least
   code. If the end page has a natural spot, use it; nothing on the real end page changes for players.

**Mockup first:** as soon as it can be looked at, push stills to your branch (`stills/`): phone 440 x 786 and the whole computer page 1886 x 959, at 2x, the example lit with
the narrator's box as it would stand; message the director with the lines and numbers, and keep building; don't wait for an answer.

**Then:** new words in `words/en.json` (they're translated later), unit test (the shown points equal `crowdRankOf`'s; three Black gained; the White one lost), the walk in
`e2e/tutorial-crowd.spec.ts`, the narrator's box covers nothing lit at any key size (`tutorial-box`), one key-size sheet of the example, looked at cell by cell.
Names whole, no text under 11 px. Update `docs/areas/tutorial.md` (or its crowd lines) and `docs/internal/handbook.md` only if it describes this; a decision
note of about five lines. Take the stills out in a last commit. Targeted lane. Message the director: head, PR text under 40 lines (new lines word for word, changed
checks old → new), what you didn't check. Don't open a PR or wait on CI.
