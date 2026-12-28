# Finish the five languages (Dec 28)

Branch `claude/languages-in` at `46490a5f` (its earlier helper is done; you own the branch now). Read first: `languages.md`, `languages-2.md`, `languages-in-code.md`, `languages-fits.md`, `lang-length-rule.md`, `languages-last.md` in `notes/briefs/`, `notes/lang-gap-2026-12-28.md`, `notes/pr-body-languages-in.md`, `docs/rules/writing.md`.

**Done:** everything up to Dec 25, and a first pass of the 49 texts of `lang-gap-2026-12-28.md` (committed as work in progress; its word tests passed, 83 of 83).

**To do, in this order:**
1. Merge origin/main in (0e7d22e7 or newer).
2. Translate what's new or reworded since: `boss.honeyPct`, `boss.honeyTitle`, `champions.again` ("You never get the same champion and color twice, so the odds change as you collect."). Compare all of English on main with the last translated state again: nothing left out.
3. Read all 49 + these in each language as a player would: short, plain, the word the game already uses for that thing in that language. Same or shorter than the English where the box is tight.
4. See each on its screen at the smallest phone (360 x 640, and 320 wide where the brief says so) and on a computer, light and dark. Text gets smaller to fit its box; a box never grows.
5. The 1 v 1 finisher (PR #1878) will merge soon and rewords `champions.pick` ("Pick your champion for boss battles and 1 v 1 wins.") and the Handbook's champion line ("Your champion fights in the God King's place in your boss battles. When you win a 1 v 1, your opponent sees it on the final board too."). Have those ten ready; the director says when to merge main again and put them in.
6. The whole `packages/app/test` folder, the typechecks, the languages specs. Update `notes/pr-body-languages-in.md`: counts, Tests, "Checks changed" old → new.

**Not now:** the tutorials' own 305 lines. Guards (`e2e/languages-guard.ts`, `e2e/languages*.spec.ts` and the rest named in docs/rules/eric.md): only the changes Eric already OK'd, listed in the PR text; for anything more, stop and tell the director.

Push only to `claude/languages-in` (stills to `claude/languages-in-stills`), in steps. No PR, no waiting on CI, no Co-Authored-By line. Report by send_message to session_01JuCWRvS8s1R844zXALBNfq: the head sha, the counts, the letters under 9 px by language, the words a native speaker should look at.
