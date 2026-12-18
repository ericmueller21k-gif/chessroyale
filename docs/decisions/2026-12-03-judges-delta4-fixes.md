# The judges after #1194's delta review 4 (Dec 3, 2026)

The review: `review/online-audit-fixes-delta4`; the brief: `notes/briefs/online-fixes-round6.md`. How it works: engine.md.

- B1: `jobMoves` is the one list a board carries and a request names. My call: a boss power's allowed search keeps every allowed move.
- M1: split requests share 1.5 searches' nodes (`splitSearches`), sent together, so two fit 12 s. I picked 1.5 over 1: at 1M a loss moves a
  median 1.15 points from 2M, about as far as 2M from 4M (`group-nodes.ts`). Owed audits wait for the round's scores.
- m1: a verdict striking nobody draws its bots from its own numbers; real numbers never tie exactly.
- The judges sim on the clocked fake: marks unchanged from round 5; longest timed request 4.05 s.
