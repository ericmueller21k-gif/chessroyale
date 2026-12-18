# Languages

American English is the source. Spanish (`es`), Brazilian Portuguese (`pt-BR`), French (`fr`), German (`de`) and Russian (`ru`) come
next (Eric, Dec 18). Decision: [2026-12-18-languages.md](../decisions/2026-12-18-languages.md).

## How it works

- **Strings:** `packages/app/src/i18n/en.json`, flat, keyed `<area>.<name>` (`settings.premoves`); each language is `<code>.json` with
  the same keys. A missing key shows the English. Placeholders are `{name}`. The translators' rules: `packages/app/src/i18n/README.md`.
- **Code:** `t(key, vars?)` from `packages/app/src/i18n/index.ts`. Never call `t()` at a module's top level (it runs before the language
  loads): call it while rendering, or wrap a list of labels in a function (`THEMES()` in Settings).
- **Loading:** `main.tsx` awaits `loadLang()` before the first render: English is in the main bundle, each other language a lazy chunk
  (`import.meta.glob`). A chunk that fails to load leaves English.
- **Which language:** Settings → Language (stored on the device, `brc.lang`; a pick reloads the page), else the browser's language when
  it's one of ours, else English. `?lang=<code>` shows one for that page only, not remembered.
- **Moved to `t()` so far:** Settings and the side menu (`FrontMenu.tsx`). Next: home and its options, the queue, the result screens,
  the Handbook's short version. Each screen moved joins the guard's `SCREENS` list.

## Eric's rule: every language fits the English box

A translation never takes more room than its English: no move, wrap or growth (docs/rules/eric.md). Guards:
- `e2e/languages.spec.ts`: each translated screen in each language and in English at every key size; every element with text of its own
  may not be wider or taller than its English twin, or spill out. It measures pixels, so the same letter count can still fail.
- `packages/app/test/i18n.test.ts`: each file has English's keys only, the same placeholders, and never more characters.

## Known: Russian and the Archivo font (Dec 18)

Archivo (the headings' and labels' font) has no Cyrillic letters, so Russian text in it falls back to the system font, whose line
spacing is taller (a 13 px label: 14 px tall in English, 16 px in Russian). The guard fails Russian on nearly every label for that
reason, not for its words. Rewording can't fix it; the fix is a font: an Archivo with Cyrillic, or a Cyrillic face added to the
Archivo family with its metrics set to Archivo's (`ascent-override`, `descent-override`, `line-gap-override`). Until then, Russian
doesn't ship.

## Running the guard locally

`npx playwright test e2e/languages.spec.ts --project phone` (under the shared e2e lock). It skips when no language file exists.
