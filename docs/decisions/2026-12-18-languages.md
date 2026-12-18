# Languages: how the strings, the loading and the guard work

Dec 18, 2026. Eric, Dec 2: "start with the few main languages"; Dec 18: "I meant languages yes". His rule (Dec 17): every language fits
the English box.

- **The languages:** Spanish, Brazilian Portuguese, French, German and Russian (the biggest chess audiences), after American English.
- **No library.** `t(key, vars?)` in `packages/app/src/i18n/index.ts` reads one flat JSON per language, `{name}` placeholders, and falls
  back to English per key. English ships in the main bundle; each other language is its own small chunk, loaded only when shown.
- **A pick reloads the page.** The language loads before the first render, so a change of language reloads where you are.
  Less code, and nothing shows half in one language (Eric, Oct 14: simple beats flashy).
- **Default:** the device's pick, else the browser's first language we have (`es-MX` reads as Spanish, `pt-PT` as Brazilian
  Portuguese), else English. `?lang=<code>` shows a language for that page only.
- **The guard measures pixels, not letters.** Same letter count can still be wider ("Optionen" is 7 px wider than "Settings"), so the e2e
  test compares each element's box with English's; the unit test's character count is the translators' first check.
- **Names stay English:** HunChess, the bosses, the God King, Classic Gold. Modes and places (Chess Town, Boss Battle) are translated.
- **The picker's row title is "Language" translated,** and each language is named in its own language in the list.
