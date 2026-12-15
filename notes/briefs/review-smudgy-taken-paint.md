# Quick review: PR #1433, board effects' late cues and Smudgy's turn hold (Opus, high; read-only; boss lane's one pass)

Effort: high: shared boss animation code that every boss with board effects uses.

The PR (branch claude/smudgy-taken-paint; body notes/pr-body-smudgy-taken-paint.md on claude/director-notes): BoardEffects
(packages/app/src/components/BossEffect.tsx) now plays cues it skipped on a long frame (new pure `boardFrames`, shared `framesSince`);
a new `BoardItem.whole` replays the rook-taken drip whole if first drawn late; Smudgy gets `turnHoldMs` (smudgyTurnMs in
packages/chess/src/bosses/smudgy.ts), so his reply waits for the moment, solo and online.

Look for, in about 30 minutes (read the diff against origin/main; no fuzz runs, no sims):
- A late cue played twice, or played after its board item is gone (a sound after the moment ended), or a burst of many late cues at once
  after a long stall (e.g. a tab back from the background): what happens then?
- `whole` restarting more than once, or an item held past its owner's end so it overlaps the next move.
- The turn hold: solo and online agree (the server's and the app's think waits), the hold sum test (boss-kit) right, no stall if the
  moment never draws (tab hidden, reduced motion), and no change to other bosses' holds.
- Allocation per frame in the effect loop (the rule: nothing allocated on a frame that does nothing).
Write findings (High/Medium/Low/nit, each with file:line and a failure case) to notes/review-smudgy-taken-paint.md on
claude/director-notes and report in under 12 lines with send_message to "@parent". Change no code.
