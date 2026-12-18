# Languages: a translation may run longer than the English (Eric's new rule, Dec 18)

Effort: high (a guard in docs/rules/eric.md changes; docs must match the code). Lane: targeted. Branch: `claude/i18n-length-rule` from origin/main.

**Eric, Dec 18 (word for word):** "Yeah, it can go longer as long as it doesn't throw anything off. Like, as long, you know, it can't like move
the actual container or just like break something, I guess. So maybe what it is if we know it's going to be longer than a certain amount that
it was before, we just have to run an extra check on it to see what the layout then looks like if it's like extra big, or we just have to
shrink the size of the text, I guess, for the container. Either way."

**Today.** `packages/app/test/i18n.test.ts` fails any translation longer in characters than its English, and `e2e/languages.spec.ts:84` fails
any translated text whose box is wider or taller than the English's ("every language fits the English box"). Both are guards listed in
`docs/rules/eric.md` under the languages rule. Because of the character count, these keys stay in English: es 7, fr 10, pt-BR 5, de 3, ru 1
(e.g. fr Back = Retour, Cancel = Annuler, Sign out = Déconnexion; de Back, Dark, Exit; pt-BR Back, Soon, Dark, Music, HELP). ru also has
Профиль and Ивенты too wide on wide screens.

**The new rule (Eric OK'd the guard change, Dec 18).** A translation may be longer than its English. What may never happen: its container
moves or changes size, or anything breaks (clips, overflows, wraps into something, pushes a neighbor). Where a longer text wouldn't fit, the
text shrinks to fit its container.

**Do.**
1. Read CLAUDE.md, `docs/rules/eric.md` (the languages rule and its guards), `packages/app/src/i18n/README.md`, `docs/rules/writing.md`,
   `.claude/LESSONS.md`; run `node scripts/impact.mjs` on what you plan to change.
2. The character check: no longer a failure. Keep it only as the trigger Eric described: a key that runs longer than its English by more
   than a set amount (put the threshold in one place) is listed for the layout check, nothing more.
3. The layout guard (`languages.spec.ts`): change "no bigger than the English box" to "the container keeps the English layout's size and
   place, and the text fits inside it whole" (no clip, no overflow, no new wrap that grows the container), at every key size.
4. The fit: the least code that works on a phone without lag (CLAUDE.md "Simple beats flashy"). Prefer CSS (e.g. a smaller step for a text
   marked as one that may run long, or a container-relative font size) over a measuring script; if a script, measure once per language
   change, never per frame. Never an ellipsis.
5. Update `docs/rules/eric.md` (the rule's words and its guards, with Eric's quote and date), `packages/app/src/i18n/README.md`, the
   languages area page, and a short decision note `docs/decisions/2026-12-18-language-length.md`.
6. Translations: the language PRs #1527 to #1531 (ru, es, de, pt-BR, fr; the Cyrillic font #1526) are merging now. Once they are on
   main (merge main into your branch; `git log origin/main` shows them), translate the keys each left in English, and fix ru's
   Профиль and Ивенты on wide screens under the new rule. Write in each language naturally; keep it short where you can.
7. Prove it: i18n.test.ts, `npx playwright test e2e/languages.spec.ts --project phone --trace off --retries 0` (under the shared e2e
   lock), and a key-size sheet of Settings and Home in fr and ru (`node scripts/key-sizes.mjs`). PR body: list every guard check changed,
   old → new (CLAUDE.md requires it).

**Don't.** Open PRs; wait on CI; force-push; print env vars or read auth files; touch any other guard. Commits end only with your
`Claude-Session:` line. American English in everything but the translations.

**Report** with send_message to the director (session_01JuCWRsjucXVmvWfxQAC7Dn): branch, head sha, the PR body, the stills' paths on a
pushed `-stills` branch.
