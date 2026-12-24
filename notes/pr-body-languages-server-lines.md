# Languages: what the server sends, in the player's language

## What changed
- The server still sends English, with no new field. The app finds each line by its English in `i18n/server` (307 texts) and shows it in the player's language (`fromServer`, where a server's answer enters the app). Names and numbers are read back out of the line, as `told` already did.
- A line the app doesn't know (an old app or a newer server) shows as it came. What a player typed is never looked up.
- The 87 lines written inside the server's code moved, word for word, to core's `SERVER_LINES`. The features' own tables stayed where they were.
- `docs/areas/languages.md` says how, and where a new line goes. Decision: `2026-12-24-server-lines.md`.

## What a player sees
- English: one line changes, on the Weekly Cup's page: "1 games still on" → "1 game still on".
- Other languages: nothing until `i18n/server` is translated; then refusals, notices and party lines come in their language.

## Left in English
- Trades, a day inside the line: "You signed in on this device in the last … days, so you can trade from it on Dec 19.", "A new way to sign in was added … paused until Dec 19.", "One of these items can't be traded until Dec 19." The trade screen already says the first two itself, with the day in the player's format.
- Names inside a line (items, crates, bosses, ranks, modes), and the lines for admins, residents and programs.
- The profile's "Wearing" tiles, for now.

## Changed checks (old → new)
- None changed or removed. New: `packages/app/test/server-lines.test.ts` (every line has its words, no words without a line, an unknown line shows as it came).

## Lane
Full by its files (`account.ts`, `payments.ts` and server code: words only, no logic).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsLyUaDAsumS4WHQGV
