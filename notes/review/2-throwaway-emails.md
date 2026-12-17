PR: https://github.com/ericmueller21k-gif/chessroyale/pull/1449 (draft, not merged; full-e2e). Repo is public.
The decision note was shortened after this packet was written (head moved one commit, docs only); the full design calls are below.

# Block throwaway email addresses at sign-up

Eric asked for sign-ups with throwaway ("disposable") email addresses to be blocked, using a maintained public list with a permissive
license, bundled as data, kept small on the Worker, and checked only when a new account is made, so existing accounts on such domains keep
working. This PR bundles the disposable-email-domains project's list and refuses a throwaway address that no account has yet at both
steps of the emailed-code sign-in: no code is sent, and a code sent before this deploy can't finish. The refusal shows one plain line in
the sign-in box.

## Where

- Branch `claude/throwaway-emails`, base `ae7df42e6` (origin/main), head `cfc594593`.
- `packages/server/src/throwaway-domains.ts` (new, generated): the list as one template string, one domain per line, sorted, with
  the source, the license note and the MIT notice in its header.
- `scripts/throwaway-domains.mjs` (new): rewrites that file from a local copy of the list (the upstream `.conf` or the PyPI package's
  `__init__.py`, read as text, never run).
- `packages/server/src/throwaway-emails.ts` (new): `THROWAWAY_LINE`, `throwawayAddress` (the domain check), `newThrowaway` (the check
  plus "no account has this address").
- `packages/server/src/api.ts`: the import and two checks, one in `/api/auth/email/start` and one in `/api/auth/email/verify`.
- `packages/server/test/throwaway-emails.test.ts` (new): the list and the routes.
- `e2e/age-gate.spec.ts`: one new test, the verify path end to end.
- `e2e/areas.json`: the two new server files added to the "landing page, sign-in and the age gate" area.
- `docs/decisions/2026-12-17-throwaway-emails.md`, `docs/areas/accounts.md`, `LICENSES.md`.

## Design calls

All in `docs/decisions/2026-12-17-throwaway-emails.md`.
- **The list:** disposable-email-domains (github.com/disposable-email-domains/disposable-email-domains), the most widely used maintained
  list. The project states CC0 1.0. I couldn't open that GitHub repo from this session (its GitHub access is limited to our repo), so I
  took the data from its PyPI mirror, `disposable-email-domains` 0.0.304 (built Dec 15, 2026), whose own license is MIT. I kept that MIT
  notice in the bundled file's header, which satisfies either license. Please confirm the upstream CC0 statement if it matters.
- **Size:** 11,752 domains, 172 KB as text, 66 KB compressed; the Worker is 1,081 KB compressed in a local dry run (`wrangler deploy
  --dry-run`, nothing uploaded), so about 6%. Kept whole: hand-trimming would make refreshes error-prone, and the alternatives are 100k+
  domains. The Set is built on first use per Worker instance, not at startup.
- **Subdomains count** (`x.mailinator.com` is caught): some services hand out subdomains. The list has no public-suffix entries (`co.uk`,
  `com.br`, …; checked), so a parent match can't catch a whole country domain. A trailing dot is ignored.
- **What "new account only" means:** refused when no account has this address yet. That covers a new account and also adding a throwaway
  address to an existing account as a way in, which would give the same thing. An account that already has the address signs in as
  before. Google isn't checked: Google accounts are Google's addresses.
- **Where:** at the start, after the per-IP rate limit and Turnstile, so the "does this throwaway address have an account?" answer is no
  faster to probe than asking for codes. That leak exists only for throwaway addresses, whose inboxes are often public anyway. Refusing
  only at the verify step would avoid it but would send every throwaway sign-up an email. The verify check is a backstop for codes sent
  before the deploy. It spends the code and comes after the ban and closed checks, so a banned account still gets the ban line
  (docs/rules/eric.md, "A ban means you can't sign in").
- **Line:** "We don't accept throwaway email addresses. Please use another email address." (400), written to `docs/rules/writing.md`.

## Where to look hardest

- `packages/server/src/throwaway-emails.ts:24`, the parent-domain loop. Must never: block a real provider, or miss a listed domain
  because of case, whitespace or a trailing dot. `cleanEmail` (accounts.ts:683) trims and lowercases first; the loop strips trailing dots
  and stops before one label, so `com` is never looked up. The test checks about 40 real providers.
- `packages/server/src/api.ts:635` (start): placed after `callerMaySend` and Turnstile, before `startEmailCode`, so no `email_codes` row
  and no Resend call for a refused address (tested: nothing sent, no row).
- `api.ts:696` (verify): after the code check, `signInBan` and `closedSignIn`, before the age question and before `signInWithIdentity` /
  `signInIfAnswered`. Must never: make an account or attach the address to the joining account. `spendEmailCode` sets the code's
  `expires_at = 0`, so the code can't be retried (tested).
- `newThrowaway` reads `users.email` (a UNIQUE column, so indexed). An address that is an account's is never refused, whatever its domain.
- Ordering against Eric's ban rule: a banned account's own address is an existing account's, so it passes this check and reaches the ban
  answer as before. A ban evader trying a *new* throwaway address is refused at the start with this line and never gets an account.
- The generated file: a template literal with only `[a-z0-9.-]` lines (the script filters to that), so no backtick or `${` can appear.

## Tests

- `packages/server/test/throwaway-emails.test.ts` (calls the real `handleAccountApi` with a stand-in mailer):
  1. The list: known services (mailinator, guerrillamail, 10minutemail, yopmail, sharklasers), a sub-subdomain and a trailing dot are
     caught; about 40 real providers (gmail, outlook, hotmail, yahoo, icloud, proton, gmx, yandex, qq, comcast, co.uk and com.br providers,
     hunchess.com, …) aren't; the bundled list is lowercase domains, unique, sorted, over 5,000 entries and under 250 KB.
  2. A new throwaway address: 400 with the line, no email sent, no code row; a real address then gets its code and signs up.
  3. An account that already has a throwaway address (made before the block) gets its code from a new device and signs in to that account.
  4. A signed-in account adding a throwaway address is refused with nothing sent; a code made as if emailed before the block is refused at
     verify, makes no account, and is spent (a retry no longer shows this line).
- `e2e/age-gate.spec.ts`, "a throwaway address (Dec 17)…" (phone): the local server sends no email (its start is mocked, as in every
  sign-in spec), but it does check codes. A code is written for `…@mailinator.com` as if emailed before the block; "I already have an
  account" → code → Continue reaches the real verify route, which refuses. The sign-in box shows the line, no account exists, the code's
  `expires_at` is 0, and nothing is wider than the phone.
- Ran, unchanged and passing: accounts-audit, age-gate, ban-sign-in, accounts, funnel, guest-limits, sign-in-races (150 tests).
- Not tested end to end: the start's refusal through the real server (the e2e server has no Resend key, so start answers 503 before the
  check). The unit tests cover it.

## Try it

Once deployed, on hunchess.com in a private window:
1. Landing → type `anything@mailinator.com` → "Email me a code" (answer the birth month question if asked). The box says "We don't accept
   throwaway email addresses. Please use another email address." and no email arrives.
2. Same with `anything@sub.mailinator.com`: refused too.
3. Type a real address you own: the code arrives as before.
4. Any account that already signs in with a throwaway address (check D1 if one exists) still gets its code and signs in.

## Out of scope

- Google sign-ins (not checked).
- Existing accounts on throwaway domains (kept, as asked; no migration, no flag).
- An automatic refresh of the list: run `scripts/throwaway-domains.mjs` on a newer copy by hand.
- MX lookups, catch-all detection, or a paid email-validation service.
- The allowlist the upstream project keeps (it's for domains that must never be listed; ours are already off the bundled list).
