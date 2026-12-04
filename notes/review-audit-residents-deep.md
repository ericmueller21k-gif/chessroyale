# Review: #1247, claude/audit-residents-deep (fc89329a)

**Verdict: merge.** The route is served and gated as its siblings are. The notes below are a follow-up on the cause, a wording point and
what to watch after the deploy.

Independent review, full lane (fair play). I read the diff before the decision note and the triage, then checked them against what I
found.

## What I ran

- `npx tsc -p packages/server --noEmit`: clean.
- `npx vitest run packages/server` on the branch: 140 files, 2,414 tests, all pass.
- The fix reverted (`residents.ts` from main) with `residents.test.ts` and `accounts-audit.test.ts`: all three new or extended checks fail
  (the program's paths, the deep route's GET and POST, and the admin gate test's new line, which goes through the Worker and gets 404 on
  main).
- None of the touched tests guards a rule in `docs/rules/eric.md`; the gate test only gains a line.

## What holds

- `/api/admin/residents/deep` now reaches its branch. It's gated by `caller` like the others (the residents' or the test accounts' Access
  token, the e2e key, or a recent admin session), and its POST is refused to an admin's session (405), so only the program writes deep
  results. The program authenticates with its Access token (`scripts/residents/client.ts`, `admin: true` sends `target.admin`), so its
  POST is `access:residents` and reaches `residentDeep`.
- The shapes agree: the program reads `{ sides }` from the GET (`scripts/residents/human.ts:97`), which `residentsDeepList` answers, and
  posts its results to the same path.
- The new test reads every `/api/admin/residents…` literal in `scripts/residents/*.ts` and checks each is on the list and answered. Every
  path the program uses today is a literal, and `scripts/residents/container/` holds no TypeScript, so the scan sees them all.

## Notes

### D1 (follow-up). The list and the branches are still two things

`packages/server/src/residents.ts:378` (the list) and `:399`, `:408`, `:417`, `:425` (the branches, by `endsWith`). The cause of the bug
was a list kept beside the branches that serve it. Exporting the list and testing the program's paths against it catches the next missing
path only if the program calls it, and the other mistake is still open: a path added to the list without a branch falls through to the
default branch (GET is the report, POST makes a resident) instead of 404. Eric's Nov 13 rule is to fix the cause rather than add a checker.
Here that's a few lines: switch on the part after `/api/admin/residents` with one `case` per route and `default: return null`, so a path is
served exactly when it has a case, and build `RESIDENT_ROUTES` from the same keys for the test. Not needed for this PR.

### D2 (wording). "Through the real router"

The rule added to `docs/areas/fairplay.md` says a route a program calls is tested "through the real router". The new test calls
`handleResidents` directly (`packages/server/test/residents.test.ts:51`), not the Worker's `route()` in `index.ts`. That catches this bug,
which lived in `handleResidents`, but not a path the Worker hands to another handler first. Either run the program's paths through
`worker.fetch` (as the admin gate test in `accounts-audit.test.ts` does), or word the rule as "through the handler that routes it".

### D3 (ops, after the deploy). This switches on code that has never run in production

The deep list, `residentDeep`'s writes and 1 v 1's pool release, which waits on deep checks, start working for the first time with this
deploy. Pooled 1 v 1 players may then be released by its rule. For the first day, watch the residents' heartbeat (`deep-list-404` should
stop and the deep count should rise) and the pool releases on the review page. The triage's follow-up, an alert on a heartbeat error that
keeps counting (ops), would have shown this weeks ago, and I agree it's worth doing.
