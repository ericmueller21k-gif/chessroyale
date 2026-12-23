# Languages: the words in a folder per area, loaded with its screens

## What changed
The words move from one `en.json` to a folder per area, `packages/app/src/i18n/<area>/<code>.json`, so several people can move the game to `t()` at once.
- Keys are still typed. Each file is its own small chunk, loaded with its area's screens (`lazy.tsx`: `lazyGroup`'s words, `worded`). Home's first load carries only home's, the menu's and the notices' areas.
- The tutorials' lines use the same loader.
- Counts are written in the text, `{n} {n|player|players}`, chosen by the browser's plural rules (three forms in Russian). No library.
- The service worker precaches English only. A translation is kept once it's used.

## What a player sees
Nothing changes: no new text and no moved box. A player who picked a language and is offline before its file was ever loaded sees English.

## Changed checks (old → new)
- `e2e/languages.spec.ts` (guards Eric's languages rule; his yes, Dec 23):
  - languages found from `i18n/<code>.json` → from every `i18n/<area>/<code>.json`
  - words read from one file → all areas' files together, English too
  - the "longer" list's pattern allows `{name}` → also a counted `{n|a|b}`
  - new: no text is drawn before its area's words are loaded (no `i18n:` console line)
  - sizes, slack, screens and what counts as a miss are unchanged
- `i18n.test.ts`: one file per language → every folder and language: only English's keys, the same placeholders, the right number of plural forms, each key named by its folder; new: counting, and loading an area's words
- `i18n-ru.test.ts`, `i18n-fr.test.ts`: removed. "Keeps every placeholder" and "no others" are in `i18n.test.ts` for all languages. "Has every key" → missing keys are listed, not failed, while the English lands before the translators; it comes back for every language when they're done.

## Lane
Targeted. `docs/areas/languages.md`, `docs/decisions/2026-12-23-words-by-area.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
