# Review: boss phase 1 job C (#1086, `claude/boss-phase1c`). Opus, xhigh, read-only, full lane. About 1.5 hours.

xhigh: solo boss battles and the Battle Tower on every boss; a bug breaks a solo match or splits solo from online.

Read `notes/briefs/rules-common.md`, the design (`git show origin/claude/boss-architecture:DESIGN.md`, 2 (a) and phase 1), the PR body
(#1086), its decision note, jobs A's and B's notes and `docs/rules/eric.md`. Review `git diff origin/main...origin/claude/boss-phase1c`.
Hardest, in order:
1. Every solo step, old → new: thinking time, `playStep`, the moment shown and how long, the no-engine fallback, the pass guard, solo's
   pacing between steps; Lights out's taps, the Rush's placements (`only`: you alone, Eric's Nov 8 rule), the Dodge's vote, the dark
   (the crowd's pick) and a reload mid-step (`begunStep`, solo-resume) for every kind, alone and on tower floors of two and three.
2. The one player-visible call: the hop on a Chub & Chirp + Birdie floor now waits his whole hold (5.0 s, as online), not 1.2 s. Is that
   the only battle it changes? Does any other floor pairing move? Is "as online" true?
3. The solo trace (`solo-steps-trace.ts`): does it record enough to prove (1)? What could differ and hash the same; what it never reaches
   (real Stockfish, a slow device, a reload at every step kind, pauses and the page hiding).
4. B's carry-ins: N5 (a begun timed step's verdict through `applyStep`, every driver), d1 (`bossMissedAll` counts only `canAnswer`;
   `connect` re-picks a host that can't answer: no host change outside a step), d3.
5. The tests: no check weaker; the 37 aliases kept only for unit tests and boss-sim (fine as a follow-up?).
Write `REVIEW.md` (blockers, should-fix, nits with file:line and a failing case; Checked; Not reached) on a new branch
`claude/boss-phase1c-review` from `origin/main`; commit AND push with `.done` (`git add -f`), check `git ls-remote`, stop. Run any test
you need, but no code fixes, no PRs, no comments. Never name the Hidden Boss. Commits end ONLY with `Claude-Session:` and your link.
