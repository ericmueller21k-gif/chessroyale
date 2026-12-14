# Independent review: PR #1413, Boingo's Big Top Tower (full lane) (Opus, xhigh, read-only)

Full lane: it grants Battle Tower tickets from runs a device sends, and adds a client message (`stackRun`). Branch `claude/boingo-stack`
(head 75342415). PR body: gh api repos/ericmueller21k-gif/chessroyale/pulls/1413 --jq .body. Read CLAUDE.md, docs/areas/bosses.md (Boingo),
docs/areas/battle-tower.md ("Tickets"), docs/decisions/2026-12-14-boingo-stack.md, .claude/LESSONS.md. Diff: git diff origin/main...origin/claude/boingo-stack.

Look hardest at:
1. **Tickets (money-like).** A solo floor's heights are worked out on the server from the taps the result sends, and the slide is the same
   every run (nothing from the seed). Can a modified client send perfect taps and take 1,000 tickets on every Boingo floor? What stops it
   (the server's clock, tap timing bounds, a run per tower the server actually started, runsMax 4)? Can a run be replayed, sent for a tower
   that never happened, sent twice, or paid on a free leave or a retried request (idempotency)? Party: the room's count. Propose the
   smallest server-side check that makes a forged run worth no more than a real one, if one is missing.
2. **Online sync and the protocol.** `stackRun` validation (types, lengths, bounds), one run a person, judging once, timeouts, a player who
   leaves or reloads mid-tower, a device that only watches, the crowd median; solo and online agreeing; a restored battle mid-tower.
3. **Rules.** stackTake's guards (never a king, check, promotion handed over, illegal position), the verdict as a power turn for the judge
   and fair play, the alternation with the Funhouse from the seed, the clocks paused and resumed exactly.
4. **Player-facing:** lines (American English, docs/rules/writing.md), nothing hidden or shifting (docs/rules/eric.md), no guard test changed.

Report with send_message to the director: findings ranked (high/medium/low), each with file:line, a concrete failing case and a fix; or
"clean". Don't push, open or comment on the PR. Run only the unit tests you need (deps may need `npm ci`).
