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
