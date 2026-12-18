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
| Squads | Escouades | the mode (its Settings heading is left out for now: see below) |
| Relay | Relais | Squads' part |
| Ladder | Ligue | the ranked ladder (tiers and divisions) |
| Events | Coupe (plural Coupes) | the Weekly Cup; "Tournois" and "Événements" ran wider than "Events" |
| Daily Quests | Quêtes | short form everywhere |
| Shop | Boutique | |
| crate | caisse | |
| Handbook | Manuel | "Manuel HunChess" |
| Contents | Sommaire | its link back up: "↑ En haut" ("↑ Sommaire" ran wider) |
| Privacy policy / Terms of service | Vie privée / Conditions | |
| Settings | Options | "Réglages" ran wider than "Settings" |
| Profile | Profil | |
| Play with friends | Entre amis | |
| Classic (the board) | Normal | the board as it always was |
| lobby | salon | |
| the queue | la file | "file d'attente" when there's room |
| party (friends playing together) | groupe | "Mon groupe", "Chez {name}"; the queue's tag " · Amis" |
| Find match | Chercher | the party's search button |
| Crowd (the mode) | Foule | "Foule · 50 v 50" |
| Classic (the mode) | Classique | |
| Default (matchmaking) | Normal | "Passer en Normal" |
| bots | bots | "Sans bot" for Bots off |
| seat | place | |
| unranked | non classé | |
| Auto chess | Auto chess | the genre's name in French too |
| 1 v 1 | 1 V 1 / 1 v 1 | unchanged |
| board | plateau | shorter than "échiquier" |
| email | mail | |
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
| quick chat | répliques | preset lines; "Chat rapide" ran a letter over |
| guest | invité | |
| sign in / sign out | se connecter / se déconnecter | |
| report (a player) | signaler | |
| tap | touchez | |
| On / Off | Activé / Désactivé | |
| Light / Dark (theme) | Jour / Nuit | "Sombre" would run longer than "Dark" |

## Left out (they show the English for now)

Core's unit check (`packages/app/test/i18n.test.ts`) fails any text with more characters than its English, and no French word as
short keeps the meaning in these, so they aren't in `fr.json`. On a guest's Settings, measured at every key size (Dec 18), PLATEAU,
Musique and ESCOUADES each fit their English boxes in pixels (full-width rows). If the rule comes to allow a noted key that the
on-screen guard passes, these are the French:

| Key | English | French | Why no shorter word |
| --- | --- | --- | --- |
| `common.back` | Back (4) | Retour (6) | the only usual word for a back button |
| `common.soon` | Soon (4) | Bientôt (7) | "À venir" is as long |
| `settings.music` | Music (5) | Musique (7) | no shorter word |
| `settings.board` | BOARD (5) | PLATEAU (7) | "ÉCHIQUIER" is 9; "JEU" would read as the whole game |
| `settings.squads` | SQUADS (6) | ESCOUADES (9) | "ÉQUIPES" would mix the mode up with teams |
| `settings.signOut` | Sign out (8) | Déconnexion (11) | the standard label; "Quitter" reads as leaving a game |
| `queue.leave` | Leave (5) | Partir (6) | leaving the party; "Quitter" is 7 |
| `queue.cancel` | Cancel (6) | Annuler (7) | the only usual word for it |
| `queue.exit` | Exit (4) | Sortir (6) | no 4-letter word |
| `queue.leaveParty` | Leave the party (15) | Quitter le groupe (17) | "Sortir du groupe" is 16 |

## Meaning trimmed to fit

- `settings.guestSignIn`: "keep your profile on any device" became "keep your profile" (garder votre profil).
- `menu.shop`: "Shop & crates" is just "Boutique"; the crates are in it.
- `home.randomBoss`: "Au hasard" (at random); it heads the list of bosses.
- `settings.themeSystem`: "Système", the usual French label for following the device.
- `settings.jumpNextInfo`: "once you've moved" became "votre coup joué", and "while you wait" is dropped, so it keeps the English's
  line count.
- `menu.events`: if events other than the Cup arrive, "Coupe" needs a new word that still fits.

- `queue.findingLobby`: "for your party" is dropped; the screen is the party's.
- `queue.tapToInvite`: "invite friends" became "inviter"; `queue.goldRinged` drops "in the grid".
- `queue.classic`: "Classique ({size})" in place of "{size} players".
- `queue.exitKeep`, `queue.exitLeave`: "Garder ma place" and "Quitter la file", without "Exit," in front.
- `queue.invited`: "Invités: {names}" without the space French puts before a colon, to fit.

## How it was checked

Settings, at every key size, French against English: every text element's box measured (width, height, overflow). After the changes
above none is wider or taller than its English. Core's guard (`e2e/languages.spec.ts`, phone project: Settings and the Handbook at every key size) passed for French. The queue has
no scene to open yet, so its strings are checked by character count only.
