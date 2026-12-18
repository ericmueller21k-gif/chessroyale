# French (fr): glossary and notes

Written for players in France. The game speaks to the player as **vous** (the usual form in French apps and on chess sites), and
an adjective about the player stays in the masculine (`Connecté`, `invité`), as French interfaces do by default.

## Glossary

| English | French | Note |
| --- | --- | --- |
| HunChess, Classic Gold, the God King, boss names | unchanged | names stay in English (README) |
| Chess Town | Échecville | a place name |
| Boss Battle | Défi boss | the mode; "Combat boss" ran wider than "Boss Battle" |
| boss | boss | French gamers use "boss" |
| Squads | Escouades | the mode (headings: ESCOUADES) |
| Relay | Relais | Squads' part |
| Ladder | Ligue | the ranked ladder (tiers and divisions) |
| Events | Coupe (plural Coupes) | the Weekly Cup; "Tournois" and "Événements" ran wider than "Events" |
| Daily Quests | Quêtes | short form everywhere |
| Shop | Boutique | |
| crate | caisse | |
| Handbook | Manuel | "Manuel HunChess" |
| Settings | Options | "Réglages" ran wider than "Settings" |
| Profile | Profil | |
| Play with friends | Entre amis | |
| Classic (the board) | Normal | the board as it always was |
| lobby | salon | |
| Auto chess | Auto chess | the genre's name in French too |
| 1 v 1 | 1 V 1 / 1 v 1 | unchanged |
| board | plateau | shorter than "échiquier" |
| square | case | |
| piece | pièce | |
| pawn | pion | |
| move | coup | |
| capture (a take) | prise | |
| premove | précoup | |
| pick (a player's chosen move) | choix | |
| the crowd | la foule | |
| clock | horloge | |
| scoresheet | feuille de partie | the chess term |
| engine | moteur | |
| team | équipe | |
| cheater | tricheur | |
| fair play | fair-play | |
| ban | ban | French gamers say "ban" |
| quick chat | chat rapide | |
| guest | invité | |
| sign in / sign out | se connecter / déconnexion | |
| report (a player) | signaler | |
| tap | touchez | |
| On / Off | Activé / Désactivé | |
| Light / Dark (theme) | Jour / Nuit | "Sombre" would run longer than "Dark" |

## Keys longer than the English

No shorter French word keeps the meaning in these. On a guest's Settings, measured at every key size (Dec 18), the headings, Musique
and Chat rapide sit in full-width rows and fit their English boxes. Retour, Bientôt and Déconnexion weren't on that page (Retour isn't
shown as text there, and the other two need a signed-in account or another screen), so the guard test has the last word on them.

| Key | English | French | Why |
| --- | --- | --- | --- |
| `common.back` | Back (4) | Retour (6) | the only usual word for a back button |
| `common.soon` | Soon (4) | Bientôt (7) | "À venir" is as long |
| `settings.music` | Music (5) | Musique (7) | no shorter word |
| `settings.board` | BOARD (5) | PLATEAU (7) | "ÉCHIQUIER" is 9 |
| `settings.squads` | SQUADS (6) | ESCOUADES (9) | "ÉQUIPES" would mix it up with teams |
| `settings.quickChat`, `settings.quickChatTitle` | Quick chat (10) | Chat rapide (11) | one letter over |
| `settings.signOut` | Sign out (8) | Déconnexion (11) | the standard label; "Se déconnecter" is 14 |
| `settings.email` | EMAIL (5) | E-MAIL (6) | the usual spelling in France |

## Meaning trimmed to fit

- `settings.guestSignIn`: "keep your profile on any device" became "keep your profile" (garder votre profil).
- `menu.shop`: "Shop & crates" is just "Boutique"; the crates are in it.
- `home.randomBoss`: "Au hasard" (at random); it heads the list of bosses.
- `settings.themeSystem`: "Système", the usual French label for following the device.
- `settings.jumpNextInfo`: "once you've moved" became "votre coup joué", and "while you wait" is dropped, so it keeps the English's
  line count.
- `menu.events`: if events other than the Cup arrive, "Coupe" needs a new word that still fits.

## How it was checked

Settings, at every key size, French against English: every text element's box measured (width, height, overflow). After the changes
above none is wider or taller than its English.
