# Languages: what the server sends, in the player's language

## What changed
- The server still sends English, with no new field. The app finds each line by its English in `i18n/server` (306 texts) and shows it in the player's language (`fromServer`, where a server's answer enters the app). Names and numbers are read back out of the line, as `told` already did. It looks only among those and the resting notices (`notices.rest.*`), so a loose notice ("{list} and {last}") never takes a line for its own.
- A price is written the language's way ("1.500"); a player's name stays as they wrote it ("Max 1,000").
- Play now still goes to the next lobby when one is full or has started: it reads the server's own line (`NetMatch.tooLate`), not the translated one. No other place decides by a translated line.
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
- None changed or removed. New: `packages/app/test/server-lines.test.ts`: every line is found by its own key (12 texts deleted one at a time, all 12 caught), no words without a line, an unknown line shows as it came; and with made-up translations, prices, names and Play now's full lobby. `paid-watch.test.ts`: one more test, a payment's line in the language shown.

## Lane
Full by its files (`account.ts`, `payments.ts` and server code: words only, no logic).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsLyUaDAsumS4WHQGV
