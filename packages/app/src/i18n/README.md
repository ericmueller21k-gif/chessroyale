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

- **Longer is allowed; growing a box isn't** (Eric's rule, `docs/rules/eric.md`, Dec 18). Write each text the natural way, as a player in
  that country says it, and keep it short where you can. A translation may run longer than its English, but it may never make its box
  bigger, wrap onto a new line that grows its box, spill out, or push anything. The check is on screen (`e2e/languages.spec.ts`: every
  translated screen, in every language, at every key size). When it fails:
  - a short label (a button, a menu item, a tab) is shown with `<Fit k="…" />` (`components/Fit.tsx`) in place of `t("…")`: its words
    get a smaller font when they'd grow or spill out of their box, and nothing else changes. Labels on one line only.
  - a sentence that wraps onto a new line is reworded shorter. A sentence never gets a smaller font.
  A text more than a fifth longer than its English in letters is listed by `npx vitest run packages/app/test/i18n.test.ts` (`LONGER_BY`
  in `longer.ts`), never failed: it's the list of texts to look at on screen. The guard says for each whether a screen it opens showed
  it; one that isn't on such a screen yet, look at by hand.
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
only when picked. A short label that may run long in another language: `<Fit k="queue.cancel" />` (`components/Fit.tsx`), which
shows `t(k)` and fits it to its box.
