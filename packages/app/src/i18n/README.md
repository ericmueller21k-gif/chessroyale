# Languages

American English is the source. `en.json` holds every player-visible string we've moved over so far, keyed by a stable id.
Each other language is `<code>.json` beside it, with **the same keys**: `es.json` (Spanish), `pt-BR.json` (Brazilian Portuguese),
`fr.json` (French), `de.json` (German), `ru.json` (Russian).

## Keys

`<area>.<name>`, in camelCase: `menu.settings`, `settings.premovesInfo`, `home.randomBoss`. The area is the screen or part of the
game (`common`, `menu`, `home`, `queue`, `settings`, `results`, `handbook`). A key never changes meaning: when the English changes
its meaning, it gets a new key. A key missing from a language shows the English.

## Placeholders

`{name}` in braces: `"Play {name}"`, `"{n} players online"`. Keep every placeholder exactly as it is (same name, same braces), and
move it wherever the sentence needs it. Never translate what's inside the braces.

## Rules for translators

- **Never longer than the English** (Eric's rule, `docs/rules/eric.md`: every language fits the English box). Count characters.
  Shorter is fine. When it can't be as short, reword. A key you couldn't fit goes in `<code>.notes.md` with why.
  Characters are the first check (`npx vitest run packages/app/test/i18n.test.ts`); the real one measures pixels on screen
  (`e2e/languages.spec.ts`), so wide letters can fail at the same count: "Optionen" is wider than "Settings". Short words (titles,
  buttons, menu items, headings) should be clearly shorter; long sentences have more room, as they wrap inside a fixed width.
- Headings in capitals stay in capitals (`"SOUND"` → `"SONIDO"`).
- Keep a leading space or ` · ` where the English has one (`" · Party"` joins the mode's name).
- Keep `›` at the end of a row link, and keep symbols such as `…`, `&` and `·` where they fit the language.
- Plain game language, as a player in that country says it. Chess terms as that country's players say them.
- **Never translated:** HunChess, Classic Gold (a board's name), and the names of bosses, the God King and other characters stay as
  they are in English. Chess Town, Boss Battle, Ladder, Squads, Relay and Daily Quests are modes and places: translate them, and use
  the same word everywhere (put it in your glossary).
- Language names in the picker are each in their own language (`Español`, `Português`), so they aren't in these files.

## Not in these files yet

The Handbook's sections (`handbook/content.ts`) and the privacy policy and terms (`screens/Legal.tsx`) stay in English for now; their
headings are translated.

## In code

`t("settings.title")`, `t("settings.playSound", { name })` from `./i18n` (falls back to English). Each language loads on its own,
only when picked.
