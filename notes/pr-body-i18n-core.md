**Languages, part 1: the strings, t(), the picker and the guard**

**What changed:**
- packages/app/src/i18n: en.json (163 keys), a README for translators, and `t(key, vars)` with no library. English stays in the main bundle; each other language is a lazy JSON chunk, with English as the fallback for any missing key.
- main.tsx loads the language before the first render. `?lang=<code>` shows one language for that page only.
- Settings, the side menu, Queue and the Handbook's headings and contents read through `t()`.
- Settings has a new LANGUAGE section, first after THE APP. It's a select with each language named in its own language, kept on the device. The default is the browser's language when it's one of ours (es-MX → es, pt-PT → pt-BR), otherwise English.
- Not wired yet, because each sits on an open branch: Home, the end screens, handbook/content.ts and the legal text.
- Decision: docs/decisions/2026-12-18-languages.md. Area page: docs/areas/languages.md.

**Player-visible:** Settings has a LANGUAGE row (English, Español, Português (Brasil), Français, Deutsch, Русский). English text is unchanged everywhere. No other language ships until its file lands and passes the guard. Stills (Settings at every key size): `claude/i18n-core-stills`.

**Eric's rule and its guard:** e2e/languages.spec.ts opens /settings and /handbook in each language and in English at all 8 KEY_SIZES. It fails on any text element that is wider or taller than its English twin, or that spills out of its box. The guard line is added under the rule in docs/rules/eric.md; the rule's text is unchanged. It was proven three ways: it fails a long fake de, passes a short one, and fails "Optionen" against "Settings" (same letter count, 7 px wider).

**Lane:** targeted. main.tsx is a shared foundation, so CI runs everything.

**Tests:** typecheck green. App unit tests: 262 files, 3778 passed. Local e2e on phone: install, board-colors, piece-sounds, handbook and front-door pass.

**Changed checks (old → new):**
- e2e/front-door.spec.ts "settings: the sections in order…": both lists now include "LANGUAGE" after "THE APP" (before, no LANGUAGE). This is not an Eric guard.
- New: e2e/languages.spec.ts (the guard for Eric's rule) and packages/app/test/i18n.test.ts.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
