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
