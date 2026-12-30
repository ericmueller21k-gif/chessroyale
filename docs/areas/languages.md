# Languages

American English is the source. The game's own texts are in Spanish (`es`), Brazilian Portuguese (`pt-BR`), French (`fr`), German (`de`)
and Russian (`ru`) too (Eric, Dec 18), each with its word list in `packages/app/src/i18n/<code>.notes.md`. Decision: [2026-12-18-languages.md](../decisions/2026-12-18-languages.md).

## How it works

- **Strings:** a folder an area, `packages/app/src/i18n/<area>/<code>.json`, flat, each key `<area>.<name>` (`settings.premoves`).
  `en.json` is the source; a language without a file, or a key it doesn't have, shows the English. Placeholders are `{name}`. The
  translators' rules: `packages/app/src/i18n/README.md`. The tutorials' lines are the same thing in their own folders
  (`tutorial/<part>/words/`), read by a key that isn't typed (`say`, there called `tt`).
- **Code:** `t(key, vars?)` from `packages/app/src/i18n/index.ts`; a wrong key fails the typecheck (`areas.ts` lists the folders, for
  the types only: a new area is its folder with an `en.json` and a line there). Never call `t()` at a module's top level (it runs before
  the words load): call it while rendering, or keep a list of keys (`THEMES` in Settings).
- **Texts from outside the app's words** (core's and chess's: a vote's options, an XP line, a refused tap): `told("vote", text)` finds
  the translation by its English; `test/i18n-told.test.ts` checks each has its key.
- **Counts:** `{n} {n|player|players}`: after the count's name, its forms as the language counts, one and other (Russian: one, few, many).
- **Numbers and dates:** the browser's own formatting in the language shown: `num(1234)`, or `locale()` for a date's
  `toLocaleDateString`; `dec(1.6)` for a score with its decimal ("1,6" in German). A count that needs both: `t("x.players", { n, shown: num(n) })` with `"{shown} {n|player|players}"`.
- **A label a narrow board cuts short** (the 50 v 50's top row) marks what may go in brackets: `"[Your ]place"`. Each language marks its own.
  The boss dock's lines do the same, with a shorter wording too, through `marked` (`components/DockWords.tsx`; the marks are in the README).
- **Him or her** (the champion in play): `{champion|He|She}`, his first, hers last, with `championWho()` as its value.
- **Labels that may run long:** `<Fit k="…" />` (`packages/app/src/components/Fit.tsx`) shows `t(k)` on one line and, in a language
  other than English, gives the words a smaller font when they'd make their box bigger than the English words do, or spill out of it
  (and keeps the line's height). Where the label is all its box holds, the words first take up to half of its padding. Measured against
  an English twin put in the label's place for a moment, once when the words change and once more after a window resize settles, never per
  frame. `hold`: the label keeps its own English words' width both ways, whatever its box does (a tag, a column several labels size);
  `hold="least"`: only shorter words keep it (a tab with room to spare). In a table, wrap it in `.fit-own`. Words made by a function:
  `<FitWords words={nth(7)} en={asEnglish(() => nth(7))} />`. A title centered in a grid has `min-width: 100%`, so longer words use the
  free room first. `room={[2, 4]}` lets a label take px beside it (a chip's dot). `useFitRows` keeps two lines in the rows the English
  takes (a trade's card). It stops at 0.6 of the font, so check the size drawn: under about 11 px (8 in the pixel font) a shorter word is better.
- **Rows and titles:** an end page's title takes `en` (`EndHeadline`). A sentence whose lines set the height of what's under it carries its
  English unseen (`data-en`: the boss pick's line; `data-en-rows={enRows(words)}`, its words in a span: the end pages' sentences). A 50 v
  50's rows over and under a phone's board are fitted to the row (`useFitLines`, `Play.tsx` and `Crowd.tsx`). Where a page's styles or
  specs count its spans (the scoreboard's header), fit the span itself with `data-fit`, no `Fit` inside. The chat's Team, All and Send let
  a longer word use their padding.
- **Loading:** the English of the areas home and the side menu are made of (`FIRST` in `index.ts`) is in the main bundle; every other file
  is its own small chunk, loaded with its area's screens. A screen says which areas its texts are in, and isn't drawn before they're here:
  - a lazy screen: `lazyGroup(() => import("./X.tsx"), ["x"])`;
  - a screen that's in the main bundle: `export const XScreen = worded(X, ["x"], <its loading view>)` (`lazy.tsx`). Its words load once home is
    up (`warmWords`), so it opens at once. A sheet or page a tap opens passes `"over"`: words that won't load say so, with Try again.
  `main.tsx` awaits `loadLang()` (FIRST's words in the language shown) before the first render. A translation that fails to load leaves
  English. A text drawn without its words shows its key and logs `i18n: no words for …`, which fails the languages guard. The service
  worker keeps a translation once it's used; it precaches English only.
- **Which language:** Settings → Language (stored on the device, `brc.lang`; a pick reloads the page), else the browser's language when
  it's one of ours, else English. `?lang=<code>` shows one for that page only, not remembered.
- **Moved to `t()` so far:** the front door (home, the side menu, the queue, parties, sign-in, friends, profiles, the ladder, the notices,
  `App.tsx`'s home notes), the chats, Daily Quests, the Weekly Cup, Settings, the Handbook's frame, the tutorials' list, the match's
  screens (Dec 23: 50 v 50, Squads, 1 v 1, Auto Chess, the votes, the end pages), the shop, the boss battles, the Battle Tower, Chess Town, the dungeon, the Colosseum, the claw machine, and (Dec 24) the words still in the code, the boss dock's most of all.
  Each screen moved joins the `measureScreens` list of one of the guard's five specs, a test a screen. Still English: the
  profile's "Wearing" tiles (their words load with the locker; left for now, Dec 23). A text core keeps too (the server or a test reads
  it) says the same in both (`i18n.test.ts`).
- **A text with an element in it:** `rich("x.sentCode", { code: <b>…</b> })` (`i18n/rich.ts`) puts it where the translation has `{code}`.
- **What the server sends** (why it refused, mostly) comes in English and is shown by it: `fromServer(line)` (`i18n/server-line.ts`), where
  the answer enters the app, finds it in `i18n/server`, names and numbers read back out; a line it doesn't know stays as it came. Never
  a player's own words. A new line goes in core's `SERVER_LINES` (or its feature's table) and `i18n/server/en.json`;
  `test/server-lines.test.ts` holds the two equal and lists what stays English (admins' lines, three trade lines with a day in them).
  Code that decides by a line reads the server's own, before `fromServer` (`NetMatch.tooLate`), never the one shown.
- **Words for core's things, found by id or by their English:** quick chat's lines (`say-words.ts`: a pick travels as its id, so each reader
  sees their own language), quests (`quest-words.ts`), the Weekly Cup's lines from the server (`cupLine`), what's resting (`rest-words.ts`).
- **Ranks:** `rankShown(rank)` ("Gold II – 45") and its parts, in `rank-words.ts`, never core's `rank.label`.
- **A text kept in English in the code** (`told("boss", text)`) is shown by the key whose English it is; a test holds the two together
  (`boss-told.test.ts`, `town-told.test.ts`). A line of the boss dock's goes through `dockSay` or `dockTold` (`dock-lines.ts`), which keep
  its short form with it. Tests read the boss battles' words without loading them (`packages/app/test/words.setup.ts`).
- **The shop** (shop, champions, crates, locker, coins, trades, scoresheets) is moved. What its screens share is in `i18n/shop-parts.tsx`:
  `usd`, `percent`, `listed`, the words for rarities, slots and colors. Core keeps its own English for the server and the Handbook, and
  `packages/app/test/shop-words.test.ts` holds the two equal, word for word. Names (items, crates, boards, champions, bosses) stay in
  English. Its guard entries are in `e2e/languages-shop.spec.ts` and `languages-coins.spec.ts`, a test a screen.

## Eric's rule: a translation may run longer, but never grows a box (Dec 18)

A translation may take more letters and more room than its English, but no box gets bigger, wraps onto a new line, spills or pushes a
neighbor for it; shorter is fine (docs/rules/eric.md; it replaced Dec 17's "every language fits the English box"). A label that
wouldn't fit gets a smaller font (`Fit`); a sentence that would wrap is reworded. Decision:
[2026-12-18-language-length.md](../decisions/2026-12-18-language-length.md). Guards:
- `e2e/languages-guard.ts`, with its screens in five spec files (`languages.spec.ts` for the front door, `languages-match`, `-shop`,
  `-coins` and `-places`; CI hands out whole files): each translated screen in each language and in English at every key size, measured element by element. A
  `?scene=` page loads every area's words, so it can't notice a screen that leaves one out of its list. No
  box (a block, a flex or grid item, a button) may be bigger than its English twin; nothing may reach further out of its box than in
  English or hold more than fits in it. Words (inline text, a `Fit` label) may be wider, and a title in free room may grow when nothing
  beside it moves (a neighbor with words of its own may be wider or narrower as they are, on its line and still starting, centered or ending there). It also lists the texts that run long (below),
  each with whether a screen it measures showed it. A pull request that changes only languages' own files measures those languages
  (`E2E_LANGS`, set by `ci-select.mjs`); main measures all of them.
  A page is measured only once the account is known: the app then sets `data-account-in` on `<html>` (main.tsx, Dec 30), as the chat column
  and other parts are drawn with its answer.
  Its pages say they're an iPhone at every size: a text another device words differently (Settings' Install note) needs its own entry.
- `packages/app/test/i18n.test.ts`: in every folder, each file has English's keys only, the same placeholders and its language's number of
  counted forms. In `i18n/`, a text missing from any of the five languages fails, so whoever adds or rewords an English text adds its five
  translations in the same change. The tutorials' lines, the Handbook's sections, the legal pages, characters' speech and the admin pages
  stay English and are outside that check. A text more than
  `LONGER_BY` (a fifth)
  longer than its English in letters is listed for the layout check, never failed (`packages/app/src/i18n/longer.ts`, the one threshold).
- `packages/app/test/no-english.test.ts`: English words written straight into a screen (text, labels, titles) fail; what stays English on
  purpose is in its lists. It doesn't see a string kept in a variable first.
- `packages/app/test/i18n-vars.test.ts`: where the code writes a key out, it gives every `{name}` its English has.

## Cyrillic in the Archivo font (Dec 18)

Archivo has no Cyrillic, so Russian draws in Roboto Flex cut to Archivo's widths and line height, added to the `Archivo` and
`Archivo Black` families in `styles.css` with a Cyrillic `unicode-range` (fetched only when a page shows Cyrillic). The fonts are
`public/fonts/archivo-cyrillic.woff2` and `archivo-black-cyrillic.woff2`, built by `scripts/build-cyrillic-font.py`. The game screens'
`Archivo Game` (Dec 29, [note](../decisions/2026-12-29-game-lettering.md)) uses the same Cyrillic file. Press Start 2P and
the banners' Inter use their own Cyrillic (`LICENSE.md` there). The line height is in the files (Dec 24): Safari has no `ascent-override`. The service worker doesn't download any of them ahead (`LAZY_FILES`). Decision:
[2026-12-18-cyrillic-font.md](../decisions/2026-12-18-cyrillic-font.md).

## Running the guard locally

`E2E_LANGS=de npx playwright test e2e/languages --project phone` (under the shared e2e lock; without `E2E_LANGS`, every language). It skips when no language file exists.

In a cloud session, use `-c scripts/github-letters/playwright.config.ts` (Dec 28): that browser draws letters narrower than GitHub's, with font
hinting off and more fonts, so a run without it was green on all 86 screens and red on GitHub on 29. `LETTERS=plain` in front runs it with the
session's own letters, as phones and Macs draw them: a text has to fit in both.
