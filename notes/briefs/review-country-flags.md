# Independent review: PR #1290, a country flag after your name in 1v1

Model Opus, effort **xhigh**, read-only (no pushes to the PR branch). Full lane: new D1 columns. Time box about 45 minutes.
PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1290, branch `claude/country-flags`, head 9b7ee27c.
Its brief and the director's mockup calls: `notes/briefs/country-flags.md`; the PR body: `notes/country-flags-pr.md` (both on `claude/director-notes`).

## Look hardest at
1. **Stored data:** the migration adds `country` and `flag_off` safely (existing rows keep working, defaults right, no rewrite of other
   columns); the first-seen country is saved once and never overwritten by a later request (travel, a VPN); a player's own pick wins;
   sign-in merge (guest to account), download and erase include both fields; guests keep theirs on the device.
2. **Input checks:** the server accepts only a real two-letter country code (or none) from the client; nothing else reaches D1 or another
   player's screen; the opponent's flag is sent only when that player's flag is on (off means no field sent).
3. **Protocol:** the new field is optional and an old client or server without it still works.
4. **Screens:** the flag shows only in the 1v1 name rows (DuelStrip), not the face-off or anywhere else; a short name that fits on main
   still fits (360 x 640 "Ann" case); a long name ellipsizes with the flag kept; the Settings "1 V 1" section's Country picker is greyed
   (not hidden) when the flag is off; every key size (`node scripts/key-sizes.mjs`); nothing hidden or shifting (docs/rules/eric.md).
5. **The Windows flag font:** loaded only where flag emoji don't draw, hosted by us, its license and attribution line present.
6. **Privacy:** the policy's one plain line is there and true; American English and the writing rules (docs/rules/writing.md).
7. Calls the helper made (PR body): flag any that break an Eric rule or the brief.

## Output
Write `notes/review-country-flags.md` on `claude/director-notes` (`git pull --rebase` first): a verdict line (MERGE / MERGE AFTER FIXES /
BLOCK), then findings ranked Blocker, Major, Minor, each with file:line, the failing case and the fix. Push it, then end with a short
report. Commits end only with a `Claude-Session:` line (no Co-Authored-By).
