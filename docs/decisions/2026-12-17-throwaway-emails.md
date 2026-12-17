# Throwaway email addresses can't make an account (Dec 17, 2026)

Eric picked it for launch (Dec 17, item 2 of the launch list). The calls made here:

- **The list:** the disposable-email-domains project's (github.com/disposable-email-domains/disposable-email-domains, which states
  CC0 1.0), the most widely used maintained list, taken from its Python package on PyPI (`disposable-email-domains` 0.0.304, built
  Dec 15, 2026; MIT, its notice kept in the bundled file). 11,752 domains: 172 KB as text, 66 KB compressed, about 6% of the Worker's
  compressed size (1,081 KB in a local dry-run build). We bundle it whole: a hand-trimmed copy would be harder to refresh, and the
  bigger lists (100,000+ domains) were too large for the Worker. `packages/server/src/throwaway-domains.ts`, written by
  `scripts/throwaway-domains.mjs` (its comment says how to refresh it). Its test checks that about 40 real providers stay allowed.
- **What's refused:** an emailed code to a throwaway address that no account has yet. That covers a new account and adding such an
  address to an account as a way in, which is the same thing a step later. An account that already has one keeps signing in with it.
  A domain under a listed one (`x.mailinator.com`) counts, since some services hand out subdomains; the list has no public suffix
  (`co.uk` and the like), so nothing real is caught by that. Google sign-ins aren't checked: Google's addresses are its own.
- **Where:** the code's start (no email is sent, so the block costs nothing), after the caller's rate limit and Turnstile, so nobody
  can probe addresses faster than they could ask for codes; and the code's check, for a code sent before the block (it's spent, and
  nothing is made). The start's refusal tells a stranger whether a throwaway address has an account; those inboxes are often public
  anyway, and refusing only after the code would mean sending every throwaway sign-up an email.
- **The line:** "We don't accept throwaway email addresses. Please use another email address." (`THROWAWAY_LINE`, 400), shown where the
  sign-in box shows the start's other refusals. No app change: the box shows the server's line.
- **Tests:** the unit tests call the real routes with a stand-in mailer (`throwaway-emails.test.ts`). The local e2e server sends no
  email, so its specs answer the code's start themselves; it does check codes, so `e2e/age-gate.spec.ts` covers the check end to end:
  a code written as if emailed before the block is refused by the real server, and the sign-in box shows the line on a phone.
