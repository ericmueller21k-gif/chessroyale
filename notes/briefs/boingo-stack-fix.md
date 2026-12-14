# Fix round: PR #1413, Boingo's Big Top Tower (Opus, xhigh, alone; full lane)

Branch `claude/boingo-stack` (head 75342415). Independent review findings below, with the reviewer's probes and fixes. Fix all of them in
this branch (no force-push, no rebase), each with a unit test (the probe as a test where there is one). Then a delta re-review follows.

## H1 (high): a solo floor pays up to 4,000 tickets for towers that never happened
server/src/tower.ts finishTowerFloor (`stack = ... stackHeightsOf(body.stack)`); core tower-shop.ts stackHeightsOf/stackTickets. Probe: a
floor dealt ["clown"], finished `{outcome:"lost", stack:[stackTapsFor(8) x4]}` 1 ms after start → 200, tickets 4,000.
Fix (director's call, the reviewer's smallest): pay a run only while the runs fit the server's own clock since `fight.startedAt`: walk them
in order, adding for each a minimum gap before it plus `introMs + stackRun(taps).ms + holdMs + outroMs`; pay only those within
`now - fight.startedAt`. New setting `boingoStack.minGapMs`: the shortest real time from a floor's start, or his last tower, to his next one
(his meter, the warning turn, the Funhouse between). Measure it from the rules (the meter's fill), don't guess; say how in the note. Also
apply minWinMs to any floor that pays tower tickets if it's a one-liner. Tests: the probe pays 0; a real-timed run pays; four runs in too
little time pay only those that fit.

## M1 (medium): online, one silent player holds the verdict ~68 s with clocks stopped
- A device that decides to watch (stackHeard with !play) sends `{t:"stackRun", key, taps: []}`; `stackTaps` keeps an empty run as `[]`
  without the clock check (today an early [] becomes "impossible", height 0, dragging the median); stackVerdict already drops no-tap runs.
- lobby.ts disconnect() (~1531): `if (this.r.phase === "boss" && this.r.stack) boingoLobby.stackStep(this.bossLobby, true)`.
- net.ts stackSend sets stackSent before send(), and send() drops silently when the socket isn't open (net.ts:705): resend a finished run
  when the same tower key is heard again with no doneAt (the server ignores a second run).
Tests: server: a watcher's [] doesn't hold or drag the median; a disconnect after the others sent judges at once.

## L1: stackTake lets a removal give a second check
Guard is `!kingAttacked(fen, mover) && kingAttacked(after, mover)`. Probe `4r2k/8/8/8/1b6/8/4PP2/4K3 w - - 0 1`, removing e2 returns a
position (attackers [b4e1] → [e8e1, b4e1]). Fix: null when `kingAttackers(after, mover).length > kingAttackers(fen, mover).length`. Test it.

## L2: the verdict's line can contradict its banner (components/Boingo.tsx STACK_LINES, stackBanner)
Pick the lines by what was taken (`shape`), not height alone; add a group for nothing taken; the top's sub when he loses nothing: "He keeps
his pawns". Lines ≥ 3 per set, dock lines ≤ 12 characters at 360x640 where they're dock lines, American English, docs/rules/writing.md.

## L3: docs vs behavior on leaves
Director's call: keep the behavior (no tickets on any leave) and make the decision note and docs/areas/battle-tower.md say "never on a leave".

## Nits
- BoingoStack.tsx:93: out of a Solo raid, "The others are stacking." while bots never stack: say something true there.
- core/src/boss.ts ~1479: move DashRush's doc comment back above `interface DashRush`.
- quietAhead (chess bosses/base.ts) foresees a test switch only via `powers.ultimate` ("funhouse"): make `?power=stack` foresee its warning too
  if it's small; otherwise leave it (test switch only) and say so.

Checks: typecheck; chess boingo-stack, server tower-shop + boss-powers-lobby, app boingo-stack + power-words, boss-lines-count, boss kit.
Report with send_message to the director, including a "Fix round" section for the PR body (what changed; changed checks old → new).
Commit messages end with the Claude-Session line only. American English.
