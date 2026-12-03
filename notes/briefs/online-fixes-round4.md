# #1194 online audit fixes, round 4 (Dec 3): the delta review 2's M1, S1, S2 and nits

Effort xhigh (online sync, judging, pay). Branch `claude/online-audit-fixes` (head 506bb1eb). Review: `git show
origin/review/online-audit-fixes-delta2:review.md` (eb1d10a), with probes in `probes/` on that branch (D1, D2, D3, the marks sim,
the mutation script). Read the review in full first.

## The director's calls
- **M1 (Must): a marked pair keeps judging.** Measure both rules with probe D1 and the marks bench (`judge-marks-bench.ts`), one run each:
  (a) the one line, `&& !unauditedFor(this.r, h.id)` in `judgeDevices`; (b) bench a device at its second unchecked job this match.
  Take (b) if D1 passes under it (a colluding pair benched at once) and its spent-day row stays near today's (about 20 of 30, 21 of 60);
  otherwise (a). Write the numbers for both in the decision note. D1 becomes a test.
- **S1: a blip's cost.** Take the review's rest option: an audit drawn during a rest is kept as owed and made when the rest ends (blame
  only; the job's numbers already scored); only an audit still unmade at the match's end fails closed. If it is more than about 60 lines,
  stop at the docs fix and say so. Either way correct the decision note and the PR body's claims with the review's table (a blip marks
  every pair audited in the next 5 minutes; a spent day about a third of a big lobby, all of a small one). Put the spent-day table in
  the note for Eric's budget call.
- **S2: a dispute with no verdict.** Where audits are due, `fallback` fails closed for the job's devices (`unaudit([a, b, ref])`) as
  `useAlone` does; keep `unvouch` for friends' lobbies and lobbies without a server. D3 becomes a test. Don't change when verdicts are
  asked during a rest (leave the review's second idea as a note).
- **Nits:** N1 both assertions (the second through `humanResults()` without the override); N2 the "3 to 5.3" wording; N3 the harness
  note; N4 engine.md's "costs one wait". N5, N6: leave, one line each in the note.

## Done means
Typecheck, the touched server tests and the probes as tests pass; the mutation script's two N1 survivors now caught. Update engine.md /
ops.md where behavior changed, the decision note (`docs/decisions/2026-12-03-judges-delta-fixes.md` or a new
`...-judges-delta2-fixes.md`), and a "Delta review 2 fixes" section in `notes/pr-body-online-audit.md` on claude/director-notes. Push
the branch; don't open PRs or wait on CI; report in 5 lines. Commits end only with a `Claude-Session:` line (no Co-Authored-By).
