# #1200 (real scale, squashed) delta review fixes (Dec 3)

Effort high (fair-play docs that must match the code and data exactly; a few lines of scale.ts). Branch
`claude/anticheat-real-scale-squashed` (head ba269fd5), PR #1200. Review: `git show origin/review/anticheat-real-scale-delta:review.md`.
Do NOT read `origin/review/anticheat-real-scale` or any commit of `claude/anticheat-real-scale` (they carry the first wording).

Do every Must, Should and Nit in the review except M2's branch deletions and the GitHub Support ask (the director and Eric do those):
- M1: rule 4 and every keyed item recorded as unread for good (the run's key went with the scale helper's box), in the report, the
  note, settings.ts's comment and fairplay.md, exactly as the review lists; 1+1's fit-half numbers labeled as never to be applied.
- M2's text part: the note's last privacy sentence says the first wording sits on #1198's closed PR and branches that the director is
  deleting (Eric asked to have GitHub purge #1198's commits). The director updates it again once that's done.
- M3: the improvers' highest rise written as "over 1,000" (or dropped) in the report; `tables` may keep printing it.
- S1 and the nits (READ_BARS empty fields, READ_PART checks and `readRecs` indices, the docstring, the "about 0.1" clause).
Typecheck; run `tables` on made-up records only to check the scale.ts changes. Add a "Delta review fixes" section to
`notes/pr-body-real-scale.md` on claude/director-notes. Push; report in 5 lines. Commits end only with a `Claude-Session:` line.
