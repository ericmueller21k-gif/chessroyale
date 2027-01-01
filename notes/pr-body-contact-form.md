**A contact form at /contact, and "Needs you": one list of what waits for a person.** Full lane (stored data, a new route open to guests, admin pages, fair play's queues).

**What a player sees**
- /contact has a form: one of six topics, a message and Send. Signed out, or with no confirmed email, it asks for an address. support@ stays beside it.
- The line under Send keeps its place, so nothing moves when it fills in. Six languages.
- The privacy policy says what we keep of a message, why and for how long. Its date is December 31.

**What an admin sees**
- A first tab, Needs you (`/admin/needs`): messages, ban appeals, reviews open over 7 days, pooled players to decide, held prizes and the Weekly Cup's sign-off. A parent's message goes first, then the oldest due.
- A message opens with who sent it, their words as text, a draft answer, Send and Close as spam. An answer goes once, from support@.
- The morning digest gets one line of counts with a link.

**How**
- `contact.ts`, `needs.ts`, `needs-admin.ts`, table `contact_messages`; settings `CONTACT_FORM` and `NEEDS`. Another part adds its items with one function in `NEED_SOURCES`.
- A fair play message queues the sender's newest games for a fresh check, at most weekly. The draft says so only when games really went.
- Why: `docs/decisions/2026-12-31-contact-form.md`.

**Checks changed, old → new**
- `payments-admin.test.ts` (2): the tab bar starts with Fair play → with Needs you, then Fair play.
- `handbook.test.ts`, Contact: "Email support@… about anything" → "Write to us about anything" and "You can also email support@…"; the form is left out of this text-only reader.
- `account-data.test.ts`: the pinned tables gain `contact_messages`. `permissions-table.ts` and `accounts-audit.test.ts` gain the new routes' rows.
- No check that guards a rule in `docs/rules/eric.md` changed.

**New tests:** `server/test/contact.test.ts` (20), `e2e/contact.spec.ts` (phone and computer).

**Not checked:** a real email, a real D1 and the whole e2e suite (the `full-e2e` label runs it).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsY8TEHRznCmRthSDn
