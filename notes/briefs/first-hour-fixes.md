# First-hour fixes (Fable round 2, Dec 3): review/fable-first-hour

Read the review (`git show origin/review/fable-first-hour:review.md`) and its stills. Effort high (screens with logic), targeted lane.
Two PRs, each from main. Mockup stills first (phone 390 x 844 and computer 1366 x 768) for anything a player sees that's new or moved.
Not here (Eric's calls, asked separately): the landing's order (sign-in first was Eric's Dec 2 call), guests in the town (Dec 2), the
first game going straight into a boss, cutting the walkthrough's slides.

## PR 1 `claude/first-hour-1`: what's wrong today (small)
1. The landing's FAQ says what's true (coins can be bought, the emails we send, what a guest can play): docs/rules/writing.md.
2. The walkthrough's OK and Skip close it for good (only the box on slide 13 does today); Settings keeps "Show the walkthrough again".
3. Pop-ups: none before the player's first finished game, at most one per home visit after; the Weekly Cup pop-up opens by itself only
   for accounts that can enter, its button reads "Enter".
4. In a player's first 3 games against bots, the bots vote Strong or Normal in the picks vote, so the first game is ordinary chess.
5. The home's live line shows its count only above a floor (settings.ts, 50 games); below it, its box stays and reads something true.
## PR 2 `claude/first-hour-2`: the first 50 v 50 (mockups first)
1. An early cut's result leads with "Out at move 14 · 82nd of 100"; "Defeat" stays for a team that lost with you still in; a gold Play
   again above the table (the table stays where it is below).
2. A first 50 v 50 coaches in the status line that already says "Waiting…": three short lines (tap a piece then a square, your team's
   picks decide; what the reveal's "best" and the score mean; when the cut comes), shown in a player's first 2 matches; "forgiven" and
   "no allowance" in plain words everywhere they show.
3. "Play a bot while you wait" from the start of a 1 v 1 search, with the search still running (the slot reserved so nothing shifts).
Decision notes, the area pages (hub.md, crowd.md), the Handbook where it changes, one focused check per item in existing specs.
`notes/pr-body-first-hour-<n>.md`; report in 5 lines after each PR. Commits end only with a `Claude-Session:` line.
