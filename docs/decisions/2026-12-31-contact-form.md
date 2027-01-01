# The contact form and "Needs you" (Dec 31, 2026)

Eric said yes to one list of what waits for a person ("Needs you"). Until the Control Room's home page opens with it, it's the first admin tab, `/admin/needs`.

- **The form** at /contact takes a topic and a message. Signed in, the answer goes to the account's own email; signed out, we ask for an address.
- **Caps** per connection, per account or address, and per day. Signed-out messages never use up an account's.
- **A fair play message** sends the sender's newest unread matches to the deep check, at most once a week, never with a case open. The draft says so only when it happened. 1 v 1 games aren't sent: that queue drops old ones.
- **An answer is sent once:** a retry after no reply uses the same key with the mail service, which knows it for a day. After that the page warns before sending again.
- **A player's words** are only ever shown as text.
- **Kept** until answered and then `CONTACT_FORM.keepDays`; spam `spamDays`. The download and account deletion cover them.
- **Other parts add to the list** with one function in `NEED_SOURCES` (`needs.ts`): kind, title, who, when, due, where it opens.
- **Chat reports** are one line a player, due in 2 days, and the digest's own line for them is gone.
- **My calls:** a parent's message comes first, then the oldest due. Locked accounts aren't listed, as they'd stay forever.
