# Brief: the last English words still in the code

Read first: `rules-common.md`, `wave2-common.md`, `lang-length-rule.md` here; `docs/areas/languages.md`; `docs/rules/writing.md`; `../translators-de.md` and `../translators-ru.md` ("ENGLISH LIST").
Branch: `claude/languages-in-code`, started from `claude/languages-ready` (#1774, f7ae484f3; not in main yet). Never push to that branch. Once #1774 is in main, merge main once.

**Why:** with German or Russian picked, a boss battle in play still shows English, because these words aren't in the language files.

**The job**
1. Through `t()` and the English files, word for word as today (English players see no change, not a pixel):
   - `screens/Play.tsx` about 316-540: "Your move.", "{n}/{n} picked", "Your pick is in.", "Clock stopped.", "Strike called.", "Pick your move.", "Take a duel.", "Take one of his … duels.", "Boss staggered.", "Asking the engine…", "Into the dark…" and whatever else stands there.
   - `screens/Hud.tsx` 109-113, 165-172 ("Move N", "BOSS · move N", "phase 2", "Phase 2"); `screens/Tower.tsx` 134-150; `screens/Crowd.tsx` "The crowd picks again"; `screens/Crates.tsx` "From the shop"; `screens/Shop.tsx` about 209; `game.ts` "Reconnecting…".
   - `town/shops/shops.ts` about 486 "Mythic ride"; `PixelIcon.tsx` 158-202 the drawing tools' labels.
   - (From the French and Portuguese reports, `../translators-fr.md`, `-pt-br.md`:) `FrontMenu.tsx` 347 "TOWN" and "DUNGEON" over the computer's right column; `Play.tsx` 429-497 "Waiting for the others", "Get ready…"; French needs its own form for 1st ("1er") in `match.nthSt…`, `boss.nth.*`, `common.nth`; `claw.insert`/`claw.refused` say "boss coin" where the rest of the game says "boss token": make them "boss token" (the one English change in this job; list it).
   - Then look for the rest yourself: every string a player can read in `packages/app/src` (JSX text, labels, titles, `aria-label`) and in what `packages/core` and the server send. Leave English on purpose: names of bosses, champions, items, crates and boards; characters' speech and the loading lines; tutorial lines; the Handbook's sections; legal pages; admin and test pages.
   If a test guards English words in one of these places, keep its meaning and list it old → new. **A guard of Eric's (docs/rules/eric.md) is never edited: tell me instead.** ("Ginger plays e5" in the dock stays as it is: `banners.test.ts`.)
2. Sentences that can't be right in other languages: `match-exit.ts:59` and the won-on-time line at `Results.tsx:174` use `bossInText` ("the …" inside a Russian sentence); `champion-on.ts:115` "him"/"her" inside `boss.kingTap`. Fix so each language can say it its own way; English reads the same.
3. Points and scores show "1.6" / "0.0" with a point where German and Russian use a comma: through the shared number helper, English the same.
4. `.pod-you-place` on the 50 v 50 end page: "3." is narrower than "3rd" and the words beside it move about 20 px. Give the place the English width.
5. One cause fix, so this doesn't come back: a unit test that fails on new English words written straight into a player's screen, if it can be made simple and without false alarms (a list of today's exceptions is fine). If it can't, say why and leave it out.
6. Write the list of new keys to `notes-new-keys.txt` in your final message: the five translators add theirs after you.

**Proof:** typecheck; app and core units; the languages guard's own specs for the screens you touched; English pictures before/after of a boss battle in play, solo and online, at 440x786 and 1886x959: no box moves. A German or Russian boss battle in play (merge `claude/lang-de` or `claude/lang-ru` in a throwaway copy, never into your branch) with a made-up translation for the new keys as long as those languages really run.
PR body per rules-common, decision note at most 250 words, `docs/areas/languages.md` true. Report the full sha to me; don't open the PR.
