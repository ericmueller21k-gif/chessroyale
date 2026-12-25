# The five languages go in (one helper, one branch, one PR)

Read first: `notes/briefs/rules-common.md`, `notes/briefs/translators.md` (how to translate, what stays English, length), `docs/areas/languages.md`, `packages/app/src/i18n/README.md`, each `packages/app/src/i18n/<code>.notes.md` (glossary), `docs/rules/eric.md` ("A translation may run longer"), `docs/rules/writing.md`. Branch `claude/languages-in` from main. Light lane (data), plus the small test change in step 6.

German, Russian, Brazilian Portuguese, French and Spanish are each finished on their own branch, made from main at 4a49838c7. Main has moved since: 296 English texts are new, 59 reworded, 102 gone, the same in every language. You bring all five up to date and into one branch.

## Steps
1. Merge `origin/claude/lang-de`, `-ru`, `-pt-br`, `-fr`, `-es` into your branch, one commit each (none has an open PR). Conflicts are only in `home`, `settings` and German's `queue`: keep main's keys, and the better wording where both have one. Push.
2. Take out the 102 gone keys in every language. Push.
3. Translate the 59 reworded and 296 new texts (`notes/languages-last-list.json`: area, key, English, and for a reworded one the old English and each language's old text). Glossary words first: one English word, one translation, everywhere. Look at where a text is used. Money, age, password and trade texts keep the exact meaning. Push after each language.
   `python3 notes/tools/langgap.py` made the list (it compares the `claude/lang-*` branches with main); main may gain a few keys while you work, so let step 6's check have the last word.
4. Put the full words back and shorten the ones too small to read:
   `notes/languages-fits-match-list.md` and `notes/languages-fits-shop-words.md` (its parts 0 and 1 first). The line: a label drawn under 9 px gets a shorter natural word. The accepted exceptions are named there.
5. The leftovers in `notes/translators-findings.md` (shorter 1 v 1 greetings, chat hints, the Battle Tower's Russian line, sign-up's sentences about as long as the English) and each translator's own "guard will be RED" list in `notes/translators-<code>.md`. Some were settled since by changes to the guard and `Fit`: check on today's main before you change a word.
6. `i18n.test.ts`: a missing key fails again, in all five languages, and update `docs/areas/languages.md` and the README to say so: whoever adds an English text adds its five translations. The tutorials' lines, the Handbook's sections, legal pages, characters' speech and admin pages stay English and stay outside that check.

## Checks
- `npx vitest run packages/app/test/i18n.test.ts packages/app/test/no-english.test.ts` and the server-words and server-lines tests; `npm run typecheck`.
- The guard, `E2E_LANGS=<code> npx playwright test e2e/languages --project phone --trace off --retries 0`, once per language with all its words in, then only the screens you fix. Run what doesn't depend on each other side by side, without overloading the machine. Loosen nothing in the guard; a miss it reports wrongly goes in your report with what you saw.
- Look by eye, on a phone (390x844) and a computer (1886x959), in every language: home, the sign-up box, the shop, a 1 v 1's start, the trade window. One sheet per language on a branch `claude/languages-in-stills`, and none of it in the PR.
- Then read each language once as a player who never saw the English.

## Report (message to the director)
The sha; counts by language; what the guard still says and why; what nobody has seen on screen; guesses for a native speaker; the PR text as a file, `notes/pr-body-languages-in.md` in your message (40 lines at most, changed checks old → new). Don't open the PR or wait on CI. A weakness in money, trades or fair play goes to the director by message, never in a file.
