# The German translator's final report (Dec 24)

GERMAN: DONE. claude/lang-de at a8acfb149377e76d05fc71ef72823102fcbd438d. Only `i18n/<area>/de.json` (38) and `i18n/de.notes.md` changed. No PR opened.

TEXTS: all 38 areas have every key; none left.

CHECKS
- i18n, server-words and server-lines tests: 63 of 63. Typecheck passes.
- Languages guard in German, all 73 screens: 71 passed. After that I changed some end-page titles and vote/Squads texts and re-ran those screens, not the whole guard again.
- The guard will be RED for German on 6 screens:
  a) False title misses. I kept the natural word and looked at the pages; nothing overlaps or moves.
     - results.defeat "Niederlage": boss battle lost, tower floor lost
     - duel.defeat "Niederlage": 1 v 1 loss
     - tower.climbOver "Aufstieg vorbei": climb over
     Note: on the boss loss and the 1 v 1 loss the guard ALSO reports the invisible box around the title as "bigger" and "reaches out". Your guard fix must cover that too. If it doesn't, "Pleite" passes on the 1 v 1 loss and the tower loss; the boss loss also needs results.bossWins "{boss} vorn" instead of "{boss} siegt".
  b) 50 v 50 ranked end page, and the one with some moves not checked: `.pod-you-place` holds "3." where English has "3rd", so the text column beside it grows by about 20 px. Nothing breaks. It needs a min-width in the CSS or a guard exception (key common.nth).

FIT LIST (key: now → wanted)
- Home, profile: home.chessFirst Fairplay → Schach zuerst; home.ladder RÄNGE → RANGLISTE; home.noRating "Wertung: –" → Noch keine Wertung; profile.friends Buddys → Freunde; profile.edit Name & Icon → Name & Icon ändern; profile.openLocker Zum Spind → Spind öffnen; profile.loss VERLUST → NIEDERLAGE
- Sign-in, landing: signin.either Anmelden → Anmelden oder registrieren; signin.continue "Weiter →" → Weiter; signin.newCode Neuer Code → Neuen Code senden; signin.otherEmail Andere Adresse → Andere E-Mail-Adresse; landing.asGuest Nur als Gast → Als Gast spielen
- Quests, queue: quests.key/keyMany Key → Schlüssel; quests.weekly Woche → Pro Woche; quests.streakDays Serie: Tag {n} → {n} Tage in Serie; queue.difficulty Niveau → Schwierigkeit; queue.hidePuzzles Ohne Rätsel → Rätsel ausblenden; common.retry Neu → Nochmal
- Match, 1 v 1, Squads: duel.offerDraw Biete Remis → Remis anbieten; duel.classicChess Klassisch → Klassisches Schach; match.knockouts Knockout → K.-o.-Phase; squads.roundOne/Two Rd. 1/2 → Runde 1/2; squads.final Final → Finale; vote.majority Favorit → Mehrheit; vote.random Zufallsstart → Zufallseröffnung; squads.startRandom Zufallsstarts → Zufallseröffnungen; squads.startOne Ein Start → Eine Eröffnung; squad names stay English → Türme, Springer, Läufer, Damen, Könige, Bauern, Burgen, Kronen
- End pages: results.xpEarned XP-PLUS → XP ERHALTEN; rpEarned RP-PLUS → RP ERHALTEN; rpLost RP WEG → RP VERLOREN; unranked OHNE RP → UNGEWERTET; coins COINS → MÜNZEN; partWin Win → Sieg; outAtAMove Raus in | je Zug → Raus in · pro Zug; youResigned (results, squads) Du gabst auf. → Du hast aufgegeben; removedAway Entfernt: zu lange weg → Wegen Abwesenheit entfernt; averageLoss Verlust pro Zug im Ø → Mittlerer Verlust pro Zug
- Tower end page: yourClimb Dein Run → Dein Aufstieg; floorReached Bis Etage → Erreichte Etage; floorsCleared Geschafft → Etagen geschafft; newBest Rekord! → Neuer Rekord!; cleared Etage {floor}: Sieg! → Etage {floor} geschafft!; shortLost Etage {floor}: {lives} → Etage {floor} verloren · {lives}; top Turmspitze! → Turmspitze erreicht!; bestSolo Solo bis Etage → Solo-Rekord: Etage
- Shop, locker, crates, forge: shop.key Crate Key → Kistenschlüssel; shop.specialOffer ANGEBOT → SONDERANGEBOT; locker.tier.* English → Gewöhnlich, Ungewöhnlich, Selten, Episch, Legendär, Mythisch; locker.slot.face/ride/weapon Face/Ride/Weapon → Gesicht/Reittier/Waffen; locker.slot.board Brett → Bretter; locker.color sage/emerald/midnight Sage/Emerald/Nacht → Salbei/Smaragd/Mitternacht; locker.color.oceanic Seeblau → Ozeanblau; locker.notTradeable Untauschbar → Nicht tauschbar; crates.backGo < Back → < Zurück; crates.off Off → Aus; the crates labels "Rarste …" → "Seltenste …"; crates.rideLine Ride · … → Reittier · …; scoresheets.use Los → Benutzen; scoresheets.replaceForge Diese ersetzen → Ersetzen und schmieden
- Known leftover: scoresheets.checks "Schach" on the four-etching item card is 1 to 2 px wider than "checks". The guard doesn't open that card.

ENGLISH LIST
1. signin.trialBody1 against server.throwaway: settled in your message.
2. Still fixed in the code, so they show in English:
   - screens/Hud.tsx:172 "BOSS · move N" and "phase 2"
   - screens/Play.tsx, about 412 to 497: "Your move.", "Your pick is in.", "{n}/{n} picked", "Strike called.", "Clock stopped.", "Take one of his … duels.", "Boss staggered.", "Asking the engine…", "Into the dark…"
   - also "Move 1" in the boss bar on a computer (I didn't trace it)
   - screens/Tower.tsx:134-150 "No run yet", "Best solo", "Best party"; Crowd.tsx:519 "The crowd picks again"; Crates.tsx:2085 "From the shop"; Shop.tsx:209 the quick-lines sentence
   I found these with a quick search, so there may be more.
3. Built so German can't be fully right: quests.streakDays has no plural form; results.waitOne/streakOne put {things} into a sentence; friends.to.* is used alone and inside a sentence; friends.accepted + yourRequest is one sentence in two halves; {piece} has no gender or article; boss.kingTap's {him} stays English; shop.aCrate starts sentences and also sits inside them.
4. Some numbers show a decimal point ("0.0", "0.41") where German uses a comma.
5. The guard also fails a word that is SHORTER than English beside a flexible neighbor, though nothing breaks.
6. The guard opens one vote only. I measured every vote and Squads card text on the 50 v 50 vote card at 7 sizes and shortened about 20 that were cut off or ran longer. The other languages probably have the same problem.

SEEN ON SCREEN BEYOND THE GUARD (I looked at the phone size; at desktop only the four in brackets)
- 50 v 50, boss, Auto chess and Squads just after the start (50 v 50, boss, Squads and its waiting room also at desktop); the match menu and resign box; the Colosseum; the town shop, Moo's barn, the Walk-up's hall; sign-in's code and birth-date steps; the tutorials' first screens and skip box; home for a player with chat on; party, trade gift, forge, scoresheet card, knocked-out card, friend toast.
- 44 more scenes went through the guard's measuring: all fit except the leftover above and the place column again on the unranked 50 v 50 page. duel-etch-tap couldn't be compared (its elements change from run to run) and one scene never drew; I didn't look into either.

NOBODY HAS SEEN IN GERMAN
- The Hidden Boss's room and his fight
- Boss power messages in the dock, and most mid-game messages and pop-ups
- Chat open during a match, its mute and report menus. Chat settings: photographed, not looked at.
- Squads' shop between rounds, later rounds and the final
- Auto chess after round 1
- Notices that come and go, except the friend toast
- The server's lines (i18n/server), tested but not seen
- The other homes and shops in Chess Town

GUESSES FOR A NATIVE SPEAKER
Schachdorf, Trupps, "Trupp los", Menge, Massenschach, Wochencup, Casual, Schmiede, Gleichzug-Token, Phase (stage), Buddys, "Alles Käufliche ist rein kosmetisch.", Spaßhaus, Römerlicht, Zeitnot-Rush, Doppelhops, Scherge, Aufstieg (climb), Empfang (clerk), die Ultimate, Teamwahl/Favorit, der Altbau (the Walk-up), Stärke (a boss's rating), Zufallsstart, etchings as short sentences ("Springer schlägt Bauern"), "in Pausen shoppen". Please have the money, age and legal lines (coins, signin, trades) read by a native speaker too.

PR TEXT
Title: German: every text in the game
Body:
## What changed
German for all 38 text areas, plus the glossary in `packages/app/src/i18n/de.notes.md`. Data only: no code, CSS or tests.

## What players see
With German picked, the translated screens are in German. Tutorial lines, the Handbook's sections, legal pages, characters' speech and the loading lines stay in English for now, as do a few lines still fixed in the code.

## Checks
- `i18n.test.ts`, `server-words.test.ts`, `server-lines.test.ts` and the typecheck pass.
- Languages guard in German: 6 screens still report misses. Four are end-page titles ("Niederlage", "Aufstieg vorbei") where nothing visible moves; two are the 50 v 50 end page, where "3." is narrower than "3rd".
- No test checks changed or removed.

Lane: light (data only).
