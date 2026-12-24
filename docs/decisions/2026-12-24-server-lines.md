# What the server says, in the player's language (Dec 24)

**Asked:** the director, for Eric's languages (Dec 18): the lines the server sends (why it refused, mostly) are looked up by the app.

- The server keeps sending English, with no new field. The app finds each line by its English in `i18n/server` (`fromServer`), as the
  Weekly Cup's lines already were, so an old app and an old server both still work: a line the app doesn't know shows as it came.
- The lines written inside the server's code moved, word for word, to core's `SERVER_LINES`. A feature's own table (trades, coins, the
  tower…) stays where it was. `packages/app/test/server-lines.test.ts` holds all of them equal to the words.
- It's used where a server's answer enters the app, never on what a player typed.
- **Left in English:** admins' and programs' lines, item, crate and boss names inside a line, and three trade lines with a day in them
  ("you can trade from it on Dec 19"): the trade screen already says those itself with the day in the player's own format.
- **English change:** the Weekly Cup's page says "1 game still on" (it said "1 games").
