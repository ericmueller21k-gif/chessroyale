# Languages

American English is the source. Spanish (`es`), Brazilian Portuguese (`pt-BR`), French (`fr`), German (`de`) and Russian (`ru`) come
next (Eric, Dec 18). Decision: [2026-12-18-languages.md](../decisions/2026-12-18-languages.md).

## How it works

- **Strings:** `packages/app/src/i18n/en.json`, flat, keyed `<area>.<name>` (`settings.premoves`); each language is `<code>.json` with
  the same keys. A missing key shows the English. Placeholders are `{name}`. The translators' rules: `packages/app/src/i18n/README.md`.
- **Code:** `t(key, vars?)` from `packages/app/src/i18n/index.ts`. Never call `t()` at a module's top level (it runs before the language
  loads): call it while rendering, or keep a list of keys and call `t()` on them while rendering (`THEMES` in Settings).
- **Labels that may run long:** `<Fit k="…" />` (`packages/app/src/components/Fit.tsx`) shows `t(k)` on one line and, in a language
  other than English, gives the words a smaller font when they'd make their box bigger than the English words do, or spill out of it
  (and keeps the line's height). Measured against an English twin put in the label's place for a moment, once when the words change and
  once more after a window resize settles, never per frame. Used by the side menu's items, Settings' theme buttons and Sign out, and the
  queue's Leave, Cancel and Exit.
- **Loading:** `main.tsx` awaits `loadLang()` before the first render: English is in the main bundle, each other language a lazy chunk
  (`import.meta.glob`). A chunk that fails to load leaves English.
- **Which language:** Settings → Language (stored on the device, `brc.lang`; a pick reloads the page), else the browser's language when
  it's one of ours, else English. `?lang=<code>` shows one for that page only, not remembered.
- **Moved to `t()` so far:** Settings and the side menu (`FrontMenu.tsx`). Next: home and its options, the queue, the result screens,
  the Handbook's short version. Each screen moved joins the guard's `SCREENS` list.

## Eric's rule: a translation may run longer, but never grows a box (Dec 18)

A translation may take more letters and more room than its English, but no box gets bigger, wraps onto a new line, spills or pushes a
neighbor for it; shorter is fine (docs/rules/eric.md; it replaced Dec 17's "every language fits the English box"). A label that
wouldn't fit gets a smaller font (`Fit`); a sentence that would wrap is reworded. Decision:
[2026-12-18-language-length.md](../decisions/2026-12-18-language-length.md). Guards:
- `e2e/languages.spec.ts`: each translated screen in each language and in English at every key size, measured element by element. No
  box (a block, a flex or grid item, a button) may be bigger than its English twin; nothing may reach further out of its box than in
  English or hold more than fits in it. Words (inline text, a `Fit` label) may be wider. It also lists the texts that run long (below),
  each with whether a screen it measures showed it.
- `packages/app/test/i18n.test.ts`: each file has English's keys only and the same placeholders. A text more than `LONGER_BY` (a fifth)
  longer than its English in letters is listed for the layout check, never failed (`packages/app/src/i18n/longer.ts`, the one threshold).

## Known: Russian and the Archivo font (Dec 18)

Archivo (the headings' and labels' font) has no Cyrillic letters, so Russian text in it falls back to the system font, whose line
spacing is taller (a 13 px label: 14 px tall in English, 16 px in Russian). The guard fails Russian on nearly every label for that
reason, not for its words. Rewording can't fix it; the fix is a font: an Archivo with Cyrillic, or a Cyrillic face added to the
Archivo family with its metrics set to Archivo's (`ascent-override`, `descent-override`, `line-gap-override`). Until then, Russian
doesn't ship.

## Running the guard locally

`npx playwright test e2e/languages.spec.ts --project phone` (under the shared e2e lock). It skips when no language file exists.
