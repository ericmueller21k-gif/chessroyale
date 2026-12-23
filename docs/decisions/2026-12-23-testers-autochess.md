# Beta testers may play Auto chess against people (Dec 23, 2026)

- While `AUTOCHESS_PVP.live` is false, the beta testers an admin added get in as well as the admins, so the people asked to test can play it.
- **The server decides,** from its own table, at every search. Removing a tester shuts it again at their next search; a game under way goes on.
- **Still not told why.** `/api/me` says `autochessOpen`, that this mode is open to the account, and never that they're a tester. It comes
  with the account's own row (`accountRow`), so home asks the database nothing more. Once the mode is live, the field isn't sent.
- The privacy policy's reasons for keeping a tester's record now include letting them try parts that aren't open to everyone yet.
- Testers get no test switches and no other admin tool.
