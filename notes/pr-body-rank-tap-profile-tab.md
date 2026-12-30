# Tap your rank for the ranks; a "Viewing public profile" tab on your own public page

**What changed for players**
- Tapping your rank on home opens the Ranks pop-up the 1 v 1 has, for the mode whose rank is shown, with your place marked. It works
  for "Unranked" and "Placement 2/5" too. The rank on your two profile pages opens it as well. Back and Escape close the pop-up first.
- With 50 v 50 or Squads picked, the pop-up's title is "Ranks · 50 v 50" or "Ranks · Squads", with that mode's rank and placements.
- Your name still opens your public profile, and View profile still opens your own page. Nothing on home moved.
- Your own public page no longer has the three dots. A gold tab, "Viewing public profile", stands out of the top card's right corner (on a
  phone, off the screen's edge), and under it a link, "View private profile", goes to your own page. When you came from there, the link
  is one step back, so Back never goes back and forth. Other players' pages are unchanged, dots included.

**New text** (tab / link)
- English: Viewing public profile / View private profile. Spanish: Viendo tu perfil público / Ver perfil privado.
- Portuguese: Vendo seu perfil público / Ver perfil privado. French: Votre profil public / Voir le profil privé.
- German: Öffentliches Profil / Privates Profil. Russian: Публичный профиль / Личный профиль.

**Changed checks (old → new); none guards a rule in `docs/rules/eric.md`**
- `home-card.spec.ts`: "a tap on your name or rank opens your public profile" → "a tap on your name opens your public profile".
- `public-profile.spec.ts`, "your own page": More options is greyed → there is no More options, and the tab says "Viewing public profile".
- New: the rank's pop-up on home (every key size, each mode, Back and Escape) and on your two pages; your two pages' Back, and the tab
  and link in six languages at every key size, with someone else's page unchanged.

**Found, not changed:** the languages check doesn't guard the public page. Tried there, it listed 21 to 38 older texts per language more than
20% longer than the English, many of them repeats (German "Herausfordern", "Freund hinzufügen"). None comes from this change.

**Lane:** targeted. On e206ed85e: typecheck and every app, server and core unit test pass; the home card, View profile and two-page specs pass
on phone and desktop. The whole e2e suite wasn't run here. Stills: branch `stills/profile-tab` at 5eeef2644.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu1Lqhe8ZZs5wM99w6
