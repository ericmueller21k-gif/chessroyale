# Answers to Neon on #1449 (Fable helper, Dec 17, commit b53791bd3)

**1. License check.** Not a finding (the reviewer marked it resolved). No change: the MIT notice stays in the generated file's header.

**2. Medium, privacy relays.** Fixed (`b53791bd3`, `packages/server/src/throwaway-emails.ts:20` and `:76`). None of the relays' 20 domains was on the bundled list (each checked), so nothing was blocked. Now `PRIVACY_RELAYS` (Apple's Hide My Email: `privaterelay.appleid.com`, `icloud.com`; DuckDuckGo: `duck.com`; Firefox Relay: `mozmail.com`, `relay.firefox.com`; Proton Pass: `passmail.net`, `passmail.com`, `passinbox.com`, `passfwd.com`; SimpleLogin's eleven) is checked before the list, so an address at one of them or under one is never refused, whatever a refresh adds. Tests (`packages/server/test/throwaway-emails.test.ts`): `:170` sends a code to and signs up one address of each service through the real routes; `:192` swaps in a list that names every relay and still refuses none. The second fails with the guard removed (checked).

**3. Medium, normalization and the route audit.** Partly real, fixed (`b53791bd3`).
- Trailing dot: already handled, and still is.
- Non-ASCII: real. `cleanEmail` doesn't reject it, and `x@ｍailinator.com` (a fullwidth m) passed the check: the start answered 200 in the test harness. Fixed in `throwaway-emails.ts:59` (`mailDomain`): the domain is read as a host name (the URL standard's reading), which folds fullwidth letters, an ideographic full stop, a soft hyphen and `%6d`. Tests `:135` (start and check) and the e2e check, which proves the Worker's own runtime folds it too.
- Found while checking: `cleanEmail` took `x<y@mailinator.com>`, and Resend reads "Name <address>". Fixed in `packages/server/src/accounts.ts:687`: a plain address only, none of `( ) < > [ ] \ , ; : "`. Test `:152`.
- `users.email` mismatch: not real. The lookup is by the exact stored string, so another spelling of an account's address is refused as new and makes nothing.
- Route audit: three kinds of writers. (a) `signInOnce`, `accounts.ts:1043` and `:1054`, reached for an email only from `api.ts:701` and `:703`, both after the check at `:696`. (b) `adoptGoogleEmail`, `accounts.ts:1077`: a Google sign-in brings its verified address. Not checked; see Eric's call 1. Test `:209` shows what it does. (c) `residents.ts:286`, `test-accounts.ts:88`, `friend-bots.ts:95`: behind Access, made-up `*.hunchess` addresses. No statement changes an email once set (both UPDATEs require `email IS NULL`).

**4. Low, the account-existence answer.** Not real. `newThrowaway` runs at `api.ts:635`, after `callerMaySend` (`:630`) and Turnstile (`:631`); the limit counts every start, refused ones too. At the check it runs only after a right code (`:696`). Test `:124` now holds that order and fails if the check moves ahead of the limit (checked).

**5. Low, bundle size and empty lines.** Not real. `throwaway-emails.ts:77` has `.filter(Boolean)`, and the list test asserts every kept line is a domain.

**Eric's calls (no behavior changed for these):**
1. Google sign-ins. A Google account made with a throwaway address still makes an account and brings that address. Recommendation: leave it. It costs one Google account per account, the same as a Gmail one, and fair play matches on the address it brings.
2. `opayq.com` (IronVest/Blur masked email) is on the upstream list and is a relay by the same definition as the five. Recommendation: add it to `PRIVACY_RELAYS` (one line) if every relay should be treated alike. I left it blocked because the instruction named five.
3. The `cleanEmail` rule applies to every sign-in, not only throwaway ones. An account whose stored address has one of those characters could no longer ask for a code. There should be none before launch; I couldn't look at the real database. It's a one-line revert, but without it the name form may be a way around the list.

**Not verified:** what Resend does with a look-alike domain or the name form. No key here and I never called it. Both are closed either way.


**Director's calls:** Google sign-ins: leave as is. opayq.com: added to PRIVACY_RELAYS (every relay treated alike). cleanEmail's plain-address rule: keep.
