# The contact form and "Needs you" (Dec 31, 2026)

Eric said yes to one list of what waits for a person ("Needs you"). It will open the Control Room's home page; until then it is the first admin tab, `/admin/needs`.

- **The form** at /contact takes a topic and a message. Signed in, the answer goes to the account's own email; signed out, we ask for an address. support@ stays, for anyone who can't reach the form.
- **Caps** per connection, per account or address, and per day. Signed-out messages have their own cap, so they can't use up an account's.
- **A fair play message** asks for a fresh check of the sender's newest games, at most once a week. The draft answer says so only when it happened.
- **An answer is sent once:** a send claims the message first, and a retry after no reply uses the same key with the mail service.
- **A player's words** are shown as text only, never as an instruction to any helper.
- **Kept** until answered and then `CONTACT_FORM.keepDays`; spam `spamDays`. The download and account deletion cover them.
- **Other parts add to the list** with one function in `NEED_SOURCES` (`needs.ts`): kind, title, who, when, due, where it opens. One that can't be read is named there.
- **My calls:** a parent's message comes first, then the oldest due. Locked accounts aren't listed, as they would stay forever; the morning digest counts them.
