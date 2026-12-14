# Fix round: PR #1411, Soul Blade must never block his other powers (Opus, xhigh, alone)

Branch `claude/stranger-floor-ults` (head d03f6d44: the director's Handbook sub-points; keep them). PR #1411. Review finding M1:

- While Soul Blade is in play and `bladePieces(fen)` is false (no bishop/knight of his, or no rook of yours), his meter sits full and no
  warning comes. `quietAhead` (packages/chess/src/bosses/base.ts ~910-925) sees "meter full, no warnAt" and returns true every turn, so
  runner.calm(true) holds his hisTurn steps (the Cyclone, stranger.ts ~1302) and his finisher (calmNow, stranger.ts ~1604). bladePieces only
  checks which pieces exist, so this lasts the rest of the battle. Failing case: floor 20, his minors traded before his meter refills after
  Gravity Well: no Cyclone, no finisher, a full meter that never warns, no Soul Blade.

**Director's call (reverses the brief's "waits for Soul Blade"):** at a full meter with Soul Blade next and `bladePieces` false, Soul Blade is
skipped for this battle: the list moves on to its next entry (floor 30+: the storm or Gravity Well; floor 20: none left, so the meter goes
empty and dimmed as after his last). Skipped means used: it never comes back later in the battle. Solo and online must agree (decide it where
the warning is decided, from the position; a restored battle keeps it; the view's `ult` names the next one). The case where pieces exist but
no pair leaves a legal position may still wait (it's rare and passes), but check that quietAhead can't hold forever then either; if it can,
use the same skip.

Also:
- A unit test: floor 30 with his minors gone and his meter full: Soul Blade is skipped, the storm warns and comes, and the Cyclone and
  finisher still play. Floor 20 the same: Gravity Well, then Soul Blade skipped, meter empty/dimmed, Cyclone still plays.
- Decision note docs/decisions/2026-12-14-stranger-floor-ults.md: say what happens when no pair fits (the skip, and why: M1); replace its
  "Found, not changed" Frostfire paragraph with one line pointing to PR #1412's note (2026-12-14-stranger-frostfire-after-storm.md).
- Internal FAQ (faq-content.ts; npm run handbook:internal) one clause if it describes the order. No ?power= links in the FAQ.
- Run the Stranger unit files, the boss kit, typecheck. Don't run the whole e2e.

Push to the same branch (no force-push, no rebase); add a short "Fix round" section to the PR body file you write at
`notes/pr-floor-fix.md`... no: send the section's text in your report instead. Report with send_message to the director.
Commit messages end with the Claude-Session line only. American English.
