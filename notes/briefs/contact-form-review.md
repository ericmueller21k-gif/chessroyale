# Independent review: the contact form and "Needs you"

Read-only review of two patches on main **7c90a04da2adb5a29bee537254d2bd5584a26f78**: `notes/patches/contact-1.patch` (source) and `contact-2.patch` (tests, words, docs) on
claude/director-notes. Apply both with `git apply --unidiff-zero` at that base; the tree must be b778737c807d8953ca04732f17613546733f345a. Body: `notes/pr-body-contact-form.md`. Rules:
`rules-common.md`, CLAUDE.md, docs/rules/writing.md. Full lane: stored data, a route open to guests, mail sent in our name, admin pages. Don't wait on CI. About 45 minutes.

Check, with your own tests (your branch `review/contact-form`, not for merging):
1. **Every limit holds:** per connection, per account or address, per day; two messages at once at the limit; signed-out messages can't use up an account's share. What it costs us at the limit.
2. **An answer goes once:** two presses, a retry after no reply, a retry after edited words, a refusal by the mail service, the same message open in two tabs, closed as spam meanwhile.
3. **Who gets it:** the account's email as it is now; an account deleted, banned, or whose email changed between message and answer; an address typed by somebody who isn't its owner.
4. **Text only:** a player's words and name are escaped everywhere they show (list, message, answer box, digest, log lines), and reach no Discord line, error or URL.
5. **The fresh check** a fair play message asks for: bounded, never ahead of the cases already waiting, never for a locked account, and the draft is true about what happened.
6. **The data:** the download, account deletion and the daily clean-up cover the table; the schema loads on real local D1 (`schema-fast.test.ts` rules); the privacy page says what the code does.
7. **"Needs you"** reads each kind within bounds on a big database, and a kind that fails is named, never silently missing.
8. Six languages: no British wording in the English, no line longer than it may be; the form at the 8 key sizes, nothing shifts when a line appears.
9. Changed checks: each really is what the body says. No guard of docs/rules/eric.md touched (`handbook.test.ts`'s "what, never how" lines stay).

Verdict first (ship, ship after fixes, or stop), then findings by weight with file:line and how you proved each, to the director and to the author (session_01JuCWRsY8TEHRznCmRthSDn).
