# Friends: your request accepted gets the toast (Dec 18, 2026)

Eric, Dec 17: "just make sure there's consistency there" (invites and requests). #1469 left this open: "a request accepted ... shows no
notice".

- When a player accepts your request, your app shows it in the invite's toast: "<Name> accepted" over "your friend request", with Close
  and Invite. The sentence runs over the two lines as the invite's does ("<Name> invited you" over "to their 50 v 50 party"), so a long
  name keeps the first line's room; "accepted your friend request" on one line cut off at every key size.
- **The call:** the app spots it (a request it had in `sent` is a friend in the next list) instead of the server storing an "accepted,
  unseen" mark. That needs no stored data and no protocol change. The cost is that an acceptance that happens while your app is closed
  shows only in your list. Storing it is a follow-up if Eric wants that notice too.
- Invite is there because a friend just made is the likeliest person to play with; it greys where there's nothing to invite to.
- Order: invites, then requests, then acceptances. A new invite replaces this toast at once, as it does a request's.
