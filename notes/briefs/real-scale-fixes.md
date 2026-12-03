# Brief: #1198's review (AntiCheat real games at scale, fixes)

Model Opus, effort xhigh (fair play, real players' privacy: full lane). Work on `claude/anticheat-real-scale` (pull first). Don't open
PRs or wait on CI. The review: `git show origin/review/anticheat-real-scale:review.md`. You hold no sealing key: read only what the sealed
cache's committed outputs and the report already say; if a fix needs a fresh read of the sealed data, say so in the PR body and leave it.
- **M3 FIRST, before any other push:** the public repo must not let anyone find a real, unmarked player our check reviews. Describe reviewed
  or watched clean players only by kind (speed, a 300-wide band, "a new account who climbed several hundred"): no exact climb, rating or
  game number, anywhere in the report, area page, decision notes or settings comments. Salt nothing in code here; say in the decision note
  that the sample's hash is public and why the report keeps to kinds. The director will squash the branch's own commits before merging so
  the old wording never reaches main; don't rewrite history yourself.
- **M1:** the rule-2 record says, in plain words, that on the "newly reviewed" reading the run alone at 12 meets rule 2, that the joint-steps
  call made after the numbers is what kept it out, and the reasons to keep it out anyway (the review's three); "fails all three" becomes
  "fails the first two"; no bar changes.
- **M2:** count the players with all seven timing parts (and each part's count); apply rule 4 to the all-seven count. If you can't count it
  without the sealed data, keep blitz's numbers for bullet in settings and say rule 4 is unread until the count is made.
- **S1-S4** as the review says (S1: if the 2+1 read needs sealed data, say 2+1 reads 1+1's numbers and that it's unmeasured); S2 first among
  the proposals for Eric. Nits where they're a line or two.
Tests: typecheck, the sim package's tests. Write the PR body (replace the old one) to `notes/pr-body-real-scale.md` on claude/director-notes,
with a "Review fixes" section. Report in 5 lines.
