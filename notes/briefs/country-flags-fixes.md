# Fix round: PR #1290 (country flags), from its independent review

Model Opus, effort **xhigh** (stored data, fair play's silent pool). Push to the PR's branch `claude/country-flags` (head 9b7ee27c);
plain pushes only, no rebase or force-push. Don't open or merge PRs. Time box about an hour.
The review: `notes/review-country-flags.md` on `claude/director-notes`. Fix everything it lists, as it says, with these director's calls:

- **M1 (residents' flags):** do it as the review proposes. Each resident gets a country of its own before its first GET `/api/me`, seeded
  by its slug, from a short weighted list in settings.ts (`RESIDENTS`) shaped like real players' countries; existing residents get theirs
  on their next sign-in. A unit test that two residents can differ and that one resident's country is stable. A line in
  `docs/areas/fairplay.md` ("Residents").
- **M2 (guest merge):** the two statements the review gives, before the guest row's delete; the case in `country-flag.test.ts`; fix the
  decision note's line.
- **M3 (the font precached):** leave it out of the service worker's precache list, with a one-line comment; check the production build's
  `sw.js` no longer lists it.
- **M4 (legal):** the director's call is to keep "on by default" (Eric's call) everywhere, on legitimate interest, and write the reasoning
  down in the decision note with the review's arguments (country level only, the player sees their own flag, one switch turns it off,
  guests and "too young" can't reach other players, the game's own purpose, no sharing). Add the flag to the privacy page's legitimate
  interests in one clause.
- **m1, m2, m3** and the **nits** as the review says (the "greyed" spellings in new text become "grayed"; leave eric.md alone). Skip the
  900 x 700 chip follow-up (pre-existing).
Writing rules: `docs/rules/writing.md` and CLAUDE.md's American words.

Checks: `npm run typecheck`; the unit tests you touch (`country-flag.test.ts`, `account-data.test.ts`, the residents' tests); one
focused e2e only if a screen changed. Update `notes/country-flags-pr.md` on director-notes: add "Fix round" (what changed per finding) and
any checks changed old → new. Commits end only with `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR`.
End with a 5-line report.
