# Languages: what the server sends, and everything ready for the translators

## What changed: the server's lines
- The server still sends English, with no new field. The app finds each line by its English in `i18n/server` (306 texts) and shows it in the player's language (`fromServer`). It looks only there and among the resting notices (`notices.rest.*`). A line it doesn't know shows as it came; what a player typed is never looked up.
- Prices are written the language's way ("1.500"); a player's name stays as they wrote it. The ban screen, a closed account's sign-in and the guest's results page show these lines too.
- Play now still goes on to the next lobby when one is full or has started: it reads the server's own line, not the translated one.
- The 87 lines written inside the server's code moved, word for word, to core's `SERVER_LINES`.

## What changed: ready for the translators
- **Fonts.** Press Start 2P and the banners' Inter get Cyrillic (Google Fonts' files, unmodified), and Inter its œ, Œ and „. All SIL Open Font License 1.1 (`public/fonts/LICENSE.md`). Each is fetched only by a page that shows its letters, so an English player downloads 28 KB less.
- **The guard sees 73 screens, was 56**, with five new scenes (`queue`, `crowd-party`, `crowd-vote`, `squads-party`, `claw`). Three languages open at once, on two workers.
- **A translator's PR** measures only the languages it changes (`E2E_LANGS`). With any other file in it, every language is measured.
- CI's timings go by the spec that ran a test, not by the file it's written in.
- The Welcome Chest's page: a Try again that fails too loads the page again. Words asked for again never come from another build.
- Decisions: `2026-12-24-server-lines.md`, `2026-12-24-languages-ready.md`. How it works: `docs/areas/languages.md`.

## What a player sees
- English: one line changes, on the Weekly Cup's page: "1 games still on" → "1 game still on". The age step's boxes move by at most 1 px on a tablet.
- Other languages: the server's lines once `i18n/server` is translated. The queue's card and unranked line, the age step and a scoresheet's count keep their English size. A held trade item's day is in digits ("30/12").
- Left in English: three trade lines with a day inside them; names inside a line (items, crates, bosses, ranks, modes); the lines for admins, residents and programs; the profile's "Wearing" tiles.

## Changed checks (old → new)
- `e2e/languages.spec.ts`, the guard of an Eric rule: 56 screens in one file → 73 in five (`languages`, `-match`, `-shop`, `-coins`, `-places`; the measuring is in `languages-guard.ts`). No screen left out; no size, slack or miss rule changed. `docs/rules/eric.md` names the new files; the rule's words stay.
- The same guard, before it measures: the element count steady three times → that, with no loading view up and no short animation running. The Weekly Cup's countdown and the vote's timer bar are held still.
- New: `server-lines.test.ts` and `server-words.test.ts`; one test in `paid-watch.test.ts`; two tests in `install.spec.ts` (both fail without the fix); `langsOf` in `ci-select.test.ts`; the fonts in `sw-versions.test.ts`. Nothing removed.

**Lane:** full by its files (`account.ts`, `payments.ts`, server code: words only, no logic). CI runs the whole suite.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
