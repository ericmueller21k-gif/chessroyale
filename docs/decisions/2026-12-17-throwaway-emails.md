# Throwaway email addresses can't make an account (Dec 17, 2026)

Eric picked it for launch (Dec 17, item 2).
- **The list:** disposable-email-domains (the project states CC0 1.0), from its PyPI package 0.0.304 (MIT, notice kept): 11,752
  domains, 66 KB compressed, about 6% of the Worker. Bundled whole so refreshes stay simple (`scripts/throwaway-domains.mjs`).
- **What's refused:** an emailed code to a throwaway address no account has yet (a new account, or adding one as a way in).
  Existing accounts keep signing in; subdomains of a listed domain count; Google sign-ins aren't checked.
- **Where:** the code's start (no email sent), after the rate limit and Turnstile; and the code's check, for codes sent before the block.
- **The line:** "We don't accept throwaway email addresses. Please use another email address."
More in `docs/areas/accounts.md`.

## Neon round 1

- **Privacy relays are never refused** (`PRIVACY_RELAYS`: Apple, DuckDuckGo, Firefox Relay, Proton Pass, SimpleLogin), after any refresh.
- **Look-alike spellings** of a listed domain are refused: the domain is read as a host name.
- **A plain address only** at every sign-in (`cleanEmail`): no brackets, quotes, commas, colons or backslashes, which Resend may read
  as a name around another address.
