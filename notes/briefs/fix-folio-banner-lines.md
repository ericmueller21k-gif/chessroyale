# Fix round for #1257 (banners and lines), from notes/review-folio-banner-lines.md

Opus, effort medium. Branch claude/folio-banner-lines (the PR's branch: commit on top, never rebase or force-push). Read the review first.
Fix in this PR, all of them:
- **A** (important): every glow `drop-shadow(0 0 var(--fb-glow, 24px) ...)` becomes `drop-shadow(0 0 calc(var(--fb-glow, 24px) / 2) ...)`
  (the 10 rules the review lists, storm's two glows). Leave the hard `5px 5px 0` shadow. Add the one `banners.test.ts` assertion the review
  proposes. Re-take the "Now" panel of `notes/assets/banners-dec5/face-before-after.png` (and the review's glow-compare) after. Run the
  banner @perf spec on phone and desktop once (`--grep @perf`), since the glow's cost on a computer was the reason for board-size.css's cut.
  Fix the PR body's "Chrome draws it as before" line to say what's true.
- **B**: Folio `ultimateWarn` "Watch the middle. A crease is coming." -> "See the pencil line? That's where it folds."
- **G** (director's call): Wrangler's `ready` goes back to Eric's one line, "I've got you in my sights." (his Oct 13 tell; at most twice a
  battle). Drop the two new ones; note it in the decision file.
- **H**: Don Dough `ultimate` "Solid gold. Hands off." -> "Solid gold. No pawn's touching her."; "Shiny, huh? Don't touch." -> "Shiny, huh?
  Your pawns can look, not touch."; Stranger `strike` "Next." -> "Gone."; Folio entrance "The first move is always the hardest." ->
  "Fold the corner if you need to stop. I won't."
- **C, D, E**: the wording fixes the review gives (bosses.md, boss-beats.ts header, said.ts header, the decision note).
- **F** stays as built (town bosses go quiet once every line is said); the director tells Eric.
Update notes/pr-body-folio-banner-lines.md (the lines list, checks changed). Run typecheck, the touched unit tests, the boss kit. Push to the
PR branch and report; the director watches CI.
