# 50 v 50: two mid-game votes (restart after the first cut; time near the end). Opus, xhigh (rules, match flow). Design + mockup first

Eric, Dec 3 00:07 UTC, word for word where it matters:
- "After the first round of eliminations ... another augment vote with the remaining players, with the option on the left being ...
  continue from the same position. The middle is restart from a random opening, and the right is restart the game completely. ... if they
  pick the continue, then nothing changes. ... we should also put something that says that those two will extend the time [of the game].
  ... all the scores still stay the same no matter what. All this is doing is ... if the position is crummy and the players recognize it,
  then they can choose to start the game over. ... the points forgiven ... we still keep that in where the first few moves ... you don't
  lose as many points because it's just both players trying to play opening moves."
- "nearing the end ... when there's fewer players left ... 3 votes: keep the time the same, or increase the time per move ... calculated
  based on the mode (bullet versus whatever) ... twice as much per turn ... I just don't want to reduce the time. ... the other option is
  time banks ... each player gets [one] ... say you don't play a move in your allotted time, it still force plays you. ... you'll
  definitely get more time to study the board, but you don't get more time to think about your move, because you still have a different
  timer than they do. Their time bank extends their time only. ... we do that when there's like 4v4, and then we could even do 2 30-second
  time banks ... to start. We can always change this later. If there's any issues or questions, let me know."

Today (main): `CROWD_CUTS` in packages/core/src/settings.ts: cuts after moves 14 (keep 34 a side), 18 (23), 22 (15), 26 (10), 30 (6),
33 (4), 39 (2), 42 (1); the move limit; the opening allowance (OPENING_ALLOWANCE, gone by move 14); the pre-game votes (augments /
opening votes; crowd-50 always has pre-game votes) and their screens; time per move by mode; the timed-out move (a helper is changing it
right now on `claude/timeout-move`: don't touch that code).

**Phase 1 (this session, then stop and report): a design note + mockup stills for Eric.** In `docs/decisions/` (draft) and on
`stills/crowd-midgame-votes`:
1. Where each vote sits: Vote 1 (Continue / Random opening / Restart) right after the first cut (move 14, 34 a side). Vote 2 (Same time /
   Double time / Time banks: 2 × 30 s each) right after the cut that leaves 4 a side (move 33). Who votes (the players still in; each side
   separately or the lobby? propose), how a tie resolves, the vote's own timer, reusing the pre-game vote's screen and code (simple beats
   flashy: reuse).
2. What a restart does to the cut schedule: the cuts are by move number; propose how they shift (e.g. the move count restarts and the
   remaining cuts move by the same number of moves) and how long it adds (show the minutes per mode), plus the line on the vote that says
   it makes the game longer. The opening allowance applies again after a restart. Scores carry over unchanged.
3. Random opening: from the opening library (`data/openings.json`), how chosen (fair, seeded), which side to move.
4. Time: "double" per mode (bullet/blitz/rapid: the per-move numbers); time banks: 2 × 30 s per player, used automatically when your move
   timer runs out with no pick? or by a tap? (propose: automatic, shown as a bank counter); a bank extends only that player's own pick
   time; the team's turn waits for the longest running bank only for players who still haven't picked? (Eric: others get to study the
   board, not think: propose exactly how the turn ends and confirm nobody can game it). What bots vote.
5. The screens: mockups (phone and computer) of both votes and of the bank counter in play. American English, plain words
   (docs/rules/writing.md).
6. A list of questions for Eric only where a call is truly his (each with your recommended answer).
Push the note and stills; four-line report to the director. **Don't build until the director sends Eric's OK.**
**Phase 2 (after the OK):** build it on `claude/crowd-midgame-votes` from main: settings in settings.ts (one block), the runner and lobby
(solo and online agree), the screens, Handbook text, tests (unit for the rules; one e2e in the crowd specs), the 50 v 50 sim once at one
setting (game length, how often each option wins with bots). Lane: targeted (rules) unless the protocol's core changes (then full).
Commits end only with `Claude-Session: <your session URL>`. American English.
