# Brief: the Hidden Boss's phase 2 hearts drain live (Eric, Dec 13)

Model Opus, effort `high` (animation and timing, a player-visible rule's look). Lane: targeted. Branch `claude/recluse-heart-drain` from main.

## Eric's words (Dec 13, from a phase 2 screenshot)
"for the hearts... it's hard to tell how much time you have before you lose one. So I think each one should like tick, like drain
basically from top to bottom. And then when it reaches 0, then it like, it disappears while it's still your turn. Right now, it only goes
away after you play a move, but we should be counting it live during your turn. So that way, if you're like, oh shit, I lost a heart,
well, I might as well take more time now."

## What's there now (verify; don't trust this)
- Rules: `packages/chess/src/bosses/recluse-phase2.ts`: `slashDue` = turnAt + `slowJudgeMs` (5 s told + 1.5 s hidden lag allowance =
  6.5 s); `phase2Clock` cuts it live. Solo ticks every 200 ms (`packages/app/src/recluse-phase2.ts:386`); online the server's clock
  (`packages/server/src/bosses/recluse.ts:319`). After the cut, the rest of that move is free.
- Display: `packages/app/src/components/RecluseHearts.tsx`, the screen `packages/app/src/screens/Recluse2.tsx`; slash scene
  `RECLUSE_PHASE2.slash` in settings.ts.
- First find out why Eric sees the heart go only after he moves. Is it the hidden 1.5 s (he moved between 5 and 6.5 s), the slash's
  wind-up, the cut not reaching the screen until a move (online state push or solo render), or the big board's own column? Fix a real
  bug at its cause.

## What to build
- The heart that's at stake (the top remaining one of your column) drains from top to bottom while it's your move on that board,
  live and smooth (CSS or a cheap per-frame fill, the least code, no lag on a phone: "simple beats flashy"). Your move made, it refills.
- It reaches empty exactly when the cut lands (the player sees the same moment the rules use). Call: drain over the whole judged time
  (`slowJudgeMs`, measured from the board's `turnAt` in the client's synced clock), so empty = cut, and the told "5 s" stays the
  number in the rules text (the allowance stays unsaid). If you think draining over 5 s reads better, decide and write why.
- At empty: the existing slash plays and the heart is gone, during your turn. After it, no heart drains for the rest of that move
  (it's free, as the rules say). Then the next move drains the next heart.
- Every board's hearts that are yours (the big board and the minis, where they show hearts) drain the same way. Bots' boards: their
  heart is cut by their rolled slow think, so don't drain theirs (or say why you did).
- Solo and online, phone and computer. Nothing shifts: the column keeps its size and place.
- Settings for any new number in `RECLUSE_PHASE2` (settings.ts). Area page `docs/areas/` (the Hidden Boss / bosses page) and a short
  decision note. The internal handbook (`npm run handbook:internal`) if its text changes.

## Checks
- `node scripts/impact.mjs` first and before pushing. Unit tests for any rules change. One focused check in the existing Recluse
  phase 2 e2e spec: mid-move the top heart is part-drained; past the judged time, the heart count drops before any move.
- Look at it frame by frame with real taps (LESSONS), and the key-sizes sheet for the phase 2 screen (`scripts/key-sizes.mjs`,
  a scene if there is one). One short clip or a strip of stills for Eric.
- Push work in progress. Write `notes/pr-body-recluse-heart-drain.md` on `claude/director-notes` (what changed, player-visible
  changes, changed checks old → new), push, report with send_message to the director. Don't open the PR.
- Standing rules: American English; commits end only with the Claude-Session line; never force-push; no secrets; don't touch
  docs/rules/eric.md guard tests without the director.
