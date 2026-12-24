# What the five translators found (for the one helper at the end, and for Eric)

**Shas, batch 1 (front door):** es pushed, ru bb7f5656, pt-BR be57fe929, fr 08e862fe (also drafts of batches 2 to 4), de: not in yet.

## Code or English to fix
- `scene-views.tsx:75` writes "Game played" in English, so "Win" beside it can't be translated without widening the XP box (fr). Use the app's own word there.
- Landing page in Russian, up to 9 px: gone once sign-up is in (`steady` in components/SignIn.tsx). Look again then.
- The guard's "grew and pushed" for a neighbor with words of its own: claude/languages-guard-neighbor, waits for Eric's yes.

## Fit list
- pt-BR: home.chessFirst, common.invite, friends.unblock, quests.weekly, landing.asGuest.

## A native speaker should check
- fr: "coins" are "écus" ("pièces" are chess pieces, "jetons" the tokens).

## Meets sign-up
- `home/` and `settings/` in all five languages; sign-up's new `signin` texts still to translate.

## From the reviewer of claude/languages-ready (MERGE at 4a49838c7; for the follow-up job, before the Russian PR merges)
- **Must be done before Russian boss words go in:** power banners are sized in the wrong font. `PowerParts.tsx:525-526` calls `document.fonts.check(f)` / `load(f)` without the words, so only the Latin file is asked about; pass the words to both. "КОМНАТА СМЕХА!" is about 45.5 of its 42 cqw (worked out from the fonts, not seen on a phone). `FightBanner.tsx:9` has the same gap (only the Latin file is fetched ahead). `speech.tsx:689` for Press Start 2P matters only if spoken lines are ever translated.
- docs/areas/languages.md:39 still says a moved screen joins `SCREENS`: it's a `measureScreens` list in one of the five specs now.
- After a deploy the Cyrillic fonts are fetched again (only the current version's cache is read): accepted.
- A styles.css change that breaks a translation shows only on main (areas.json doesn't run the guard for it): as before the branch; decide when translations are in.

## From layout fixes 16 (Dec 24): measured with de, ru, fr, pt-BR in GitHub's browser
Shorter words needed (someone who knows the language checks them; the 1 v 1's greeting tiles at 320, 360 and partly 390 px):
- de "Schneewahnsinn!" (soft hyphen after "Schnee"), "Nicht, solange ich stehe!" ("Nicht mit mir!")
- ru "Да здравствует король!" ("Слава королю!"), "С праздниками!" (soft hyphen after "праздни", no room to spare), "Не пройдёте, пока я здесь!" (none yet), "Чуть-чуть не хватило!" ("Почти!")
- fr "Pas tant que je tiens !" ("Pas devant moi !"); pt-BR "Só por cima de mim!" fits, but not in 10% wider letters
Chat hints that still end in dots at 320 px: de "Melde dich zum Chatten an.", "Der Chat ist nur zum Lesen.", fr "Compte requis pour écrire.", ru "Чат только для чтения." (3 px)
Guard red with de and ru: "Der Chat ist aus." / "Чат выключен." are wider than "Chat is off." and push the button beside them (queue, both parties; tablet across and computers).
- ru "Этаж {n} проигран · осталась 1 жизнь" (Battle Tower, a floor lost): 5 px out on the small phone, 8 px lower on the big one: shorter words needed

## Sign-up's sentences (its reviewer, Dec 24, with a pretend German 35% longer): keep each about as long as the English
- `signin.up.agree` ("By playing, you're 13 or older…"): one line on the big phone, the tablet across and computers; two lines grow the whole box by 17 px. Matters most.
- `signin.confirm.why`, `signin.card.why`, and the support code's sentence: one line more on the smaller phones grows their box.
