# Languages (Eric, Dec 2: "we haven't added languages yet ... start with the few main languages"; Dec 18: "I meant languages yes")

Standing rule (docs/rules/eric.md, Dec 17): **every language fits the English box.** A translation never takes more room than its English
anywhere; reword to fit; shorter is fine; nothing moves, wraps or grows when the language changes. The languages build adds its guard test.

First languages (director's call, the biggest chess audiences): Spanish (es), Brazilian Portuguese (pt-BR), French (fr), German (de),
Russian (ru). American English stays the source.

## The core helper (branch claude/i18n-core, from main)
1. **First 15 minutes, push this before anything else:** `packages/app/src/i18n/en.json`, the player-visible English strings, keyed by
   stable ids (`home.play`, `settings.language`, …), starting with the screens a new player sees first: home and its options, the queue,
   Settings, the side menu, the result screens, the Handbook's short version (`packages/app/src/handbook/content.ts`). Also
   `packages/app/src/i18n/README.md`: the key scheme, the placeholder format (`{name}`, `{n}`), and that each language is
   `<code>.json` with the same keys. The translators read that file.
2. Then: a tiny `t(key, vars?)` (no library; falls back to English), the language picker in Settings (device-stored; default from the
   browser's language when it's one of ours, else English), and wiring `t()` into those first screens. A lazy load per language (one
   small JSON chunk), never all at once.
3. The guard (Eric's rule): an e2e check that renders those screens in each language at every key size (`KEY_SIZES`) and fails when any
   text element is wider or taller than its English box or wraps. Add the rule's guard line to docs/rules/eric.md (the rule's own text
   unchanged) and the test to e2e/areas.json.
4. Decision note `docs/decisions/2026-12-18-languages.md` (under 250 words), area page `docs/areas/languages.md`.

## A translator helper (one per language, branch claude/i18n-<code>, from claude/i18n-core)
1. Wait for `packages/app/src/i18n/en.json` on origin/claude/i18n-core (fetch every 60 s, at most 20 minutes; meanwhile read
   docs/rules/writing.md, docs/internal/handbook.md's rules sections and the Handbook to learn the game's words).
2. Write `packages/app/src/i18n/<code>.json` with every key: natural, plain game language a player of that country uses (chess terms
   as that country's players say them; the game's names — HunChess, the God King, boss names — as the core's README says), the same
   placeholders, and **never longer than the English** (count characters; where it can't be shorter, reword; mark a key you couldn't fit
   in `packages/app/src/i18n/<code>.notes.md`).
3. A glossary at the top of the notes file (the 30 or so game words and their translation) so later strings stay consistent.
4. Keep pulling claude/i18n-core (`git merge`, no rebase) and translate new keys as they land. Push at each step.
Run the core's guard test for your language if it exists by then; otherwise a unit check that your file has every key and every
placeholder.

Everyone: stop at start + 55 minutes; push; send_message the director (session_01JuCWRsjucXVmvWfxQAC7Dn): branch, head, what's done, what's
left, tests. Rules as in notes/briefs/lane-hour.md (American English in docs and commits; `Claude-Session:` line only; no force-push; no
PRs; nothing private in the public repo).
