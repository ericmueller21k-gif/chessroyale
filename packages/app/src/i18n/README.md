# Languages

American English is the source. Each area of the game has a folder (`home/`, `settings/`, `shop/`, …), and its `en.json` holds the area's
player-visible strings, keyed by a stable id. Each other language is `<code>.json` beside it, with **the same keys**: `es.json` (Spanish), `pt-BR.json` (Brazilian Portuguese),
`fr.json` (French), `de.json` (German), `ru.json` (Russian).

## Keys

`<area>.<name>`, in camelCase: `menu.settings`, `settings.premovesInfo`, `home.randomBoss`. The area is the folder's
name; `common` is for words several areas share (Back, Try again). A key never changes meaning: when the English changes
its meaning, it gets a new key. Whoever adds an English text adds its five
translations in the same change, with the words in each language's `<code>.notes.md`: `test/i18n.test.ts` fails for a missing one. (If one is
ever missing, the game shows the English.)

## Placeholders

`{name}` in braces: `"Play {name}"`, `"{n} players online"`. Keep every placeholder exactly as it is (same name, same braces), and
move it wherever the sentence needs it. Never translate what's inside the braces.

## Counts

`"{n} {n|player|players}"`: the braces with bars pick the word for the number `n`. Keep the name before the first bar and write your
language's own forms after it, always all of them, in this order:

- Spanish, Portuguese, French, German: two, one and other: `{n|jugador|jugadores}`.
- Russian: three, one, few and many: `{n|игрок|игрока|игроков}` (1 игрок, 2 игрока, 5 игроков).

You may put more of the sentence inside when the rest changes with the number too: `{n|juega un amigo|juegan {n} amigos}` doesn't work
(no braces inside braces), so repeat the bars instead: `{n|juega|juegan} {n} {n|amigo|amigos}`.

## Him and her

The champion beside the player is a man or a woman. `{champion|He|She} strikes!` has his form first and hers second. Put in it whatever
changes with the person. Russian has three forms everywhere, so it writes hers twice: `{champion|Он ударил|Она ударила|Она ударила}`. When
your sentence is the same for both, write the same words in each: `{champion|Schlägt|Schlägt}`.

## Words that may go: `[…]`

The box under the board in a boss battle has one line. A text there marks which of its words it can do without, and the game leaves them out
only on a screen too narrow for the whole line. Mark your own words, in your own order, or none. A bracket never holds another one.

- `He strikes[ the boss]!`: left out first ("He strikes!").
- `He takes [the blow|it]!`: the words after the bar are said in place of those before it.
- `3/8[+ picked]`: left out last, when the shorter words don't fit either.
- `[+|Chances ]`: said only once the line is in its shorter words.

Keep the shortest reading short: at most about 21 letters. The 50 v 50's top row marks its words the same way: `[Your ]place`.

## Rules for translators

- **Longer is allowed; growing a box isn't** (Eric's rule, `docs/rules/eric.md`, Dec 18). Write each text the natural way, as a player in
  that country says it, and keep it short where you can. A translation may run longer than its English, but it may never make its box
  bigger, wrap onto a new line that grows its box, spill out, or push anything. The check is on screen (`e2e/languages-guard.ts`: every
  translated screen, in every language, at every key size). When it fails:
  - a short label (a button, a menu item, a tab) is shown with `<Fit k="…" />` (`components/Fit.tsx`) in place of `t("…")`: its words
    get a smaller font when they'd grow or spill out of their box, and nothing else changes. Labels on one line only.
  - a sentence that wraps onto a new line is reworded shorter. A sentence never gets a smaller font.
  A text more than a fifth longer than its English in letters is listed by `npx vitest run packages/app/test/i18n.test.ts` (`LONGER_BY`
  in `longer.ts`), never failed: it's the list of texts to look at on screen. The guard says for each whether a screen it opens showed
  it; one that isn't on such a screen yet, look at by hand.
- **Run the check with both kinds of letters** (Dec 28). GitHub's browser draws letters a little wider than a cloud session's: it fits each to
  whole pixels, and has fewer fonts for a sign ours don't have (`✓`). Phones and Macs draw them the session's way, so a text has to fit in
  both. Build once (`npm run build`), then
  `E2E_PREBUILT=1 npx playwright test -c scripts/github-letters/playwright.config.ts e2e/languages --project phone` for GitHub's letters, and
  the same with `LETTERS=plain` in front for the plain ones.
- Headings in capitals stay in capitals (`"SOUND"` → `"SONIDO"`).
- Keep a leading space or ` · ` where the English has one (`" · Party"` joins the mode's name).
- Keep `›` at the end of a row link, and keep symbols such as `…`, `&` and `·` where they fit the language.
- Plain game language, as a player in that country says it. Chess terms as that country's players say them.
- **Never translated:** HunChess, Classic Gold (a board's name), and the names of bosses, the God King and other characters stay as
  they are in English. Chess Town, Boss Battle, Ladder, Squads, Relay and Daily Quests are modes and places: translate them, and use
  the same word everywhere (put it in your glossary).
- **`crates.whyBoss`:** `{boss}` is "Babur's" in English and the bare name ("Babur") in yours: say whose in the sentence.
- **Names of items, crates, boards and champions** aren't in these files. They stay in English for now.
- Language names in the picker are each in their own language (`Español`, `Português`), so they aren't in these files.

## Not in these files yet

The Handbook's sections (`handbook/content.ts`) and the privacy policy and terms (`screens/Legal.tsx`) stay in English for now; their
headings are translated.

## In code

`docs/areas/languages.md`: `t("settings.title")`, `t("settings.playSound", { name })`, and which words load with which screen.
