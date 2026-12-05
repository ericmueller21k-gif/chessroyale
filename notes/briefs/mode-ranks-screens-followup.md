# Follow-up to #1258 (ranked 50 v 50 and Squads on screen), from notes/review-mode-ranks-screens.md

Opus, effort high (a protocol field and screens). Branch claude/mode-ranks-screens-2 from main (#1258 merged). Targeted lane.
Do all of these:
- **M1:** the lobby's state carries an optional `ranked: boolean` (from the server's existing `crowdRankedLobby` / `squadsRankedLobby`);
  the match menu's Leave and Resign confirms in 50 v 50 and Squads add, only when `ranked` is true, the cost line in 1 v 1's form (for
  example "Leaving now counts as last place still open and costs 10 RP more.", numbers from LEAVES/settings). Nothing shifts: the line's
  room is there in every lobby or the confirm keeps one size.
- **M2** (the wait's final state), **M3** (stop polling when nothing listens), **M4** (shoot the real Squads lines at every key size; shorten or
  wrap if they clip at 360), **M5** ("Gold II – 45 (no change)").
- **N1, N3, N4, N5** as the review says. **N2** (fold the duplicate `ranked_modes` read) too.
Update docs/areas/hub.md / ranked.md, the decision note (call 3 replaced by M1), the Handbook if a line changes. PR body in
notes/pr-body-mode-ranks-screens-2.md on claude/director-notes (what changed, player-visible, checks changed old -> new, the key-size sheet).
Push and report; don't open the PR.
