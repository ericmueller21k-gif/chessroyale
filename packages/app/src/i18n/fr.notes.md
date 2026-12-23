# French (fr): glossary and notes

Written for players in France. The game speaks to the player as **vous** (the usual form in French apps and on chess sites), and
an adjective about the player stays in the masculine (`Connecté`, `invité`), as French interfaces do by default.

## Glossary

| English | French | Note |
| --- | --- | --- |
| HunChess, Classic Gold, the God King, boss names | unchanged | names stay in English (README) |
| Chess Town | Échecville | a place name |
| Boss Battle | Défi boss | the mode; "Combat boss" ran wider than "Boss Battle" |
| Battle Tower | Tour de combat | |
| Welcome Chest | Coffre d'accueil | "Coffre de bienvenue" wraps in the tutorials' list on a small phone |
| boss | boss | French gamers use "boss" |
| Squads | Escouades | the mode; its Settings heading is ESCOUADES |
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
| Light / Dark (theme) | Clair / Sombre | the usual French labels for a theme |

## Once left out, now in (Dec 18)

Until Dec 18 the core's unit check failed any text with more characters than its English, so these showed the English. Eric's Dec 18 rule
lets a translation run longer as long as no box grows (docs/rules/eric.md), so they're in. The buttons among them (Déconnexion, Quitter,
Annuler, Sortir) are `Fit` labels: where the word would grow its button, it gets a smaller font. `common.back` is the back arrow's
screen-reader label, and `queue.leaveParty` the party's back arrow's.

| Key | English | French |
| --- | --- | --- |
| `common.back` | Back | Retour |
| `common.soon` | Soon | Bientôt |
| `settings.music` | Music | Musique |
| `settings.board` | BOARD | PLATEAU |
| `settings.squads` | SQUADS | ESCOUADES |
| `settings.signOut` | Sign out | Déconnexion |
| `queue.leave` | Leave | Quitter |
| `queue.cancel` | Cancel | Annuler |
| `queue.exit` | Exit | Sortir |
| `queue.leaveParty` | Leave the party | Quitter le groupe |

## Meaning trimmed to fit (under the Dec 17 count; may be restored where the screen check passes)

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

Dec 18, with the keys once left out: the guard as it changed that day (no box bigger than its English, nothing reaching out of its box)
passed for French at every key size. The queue still has no screen the guard opens; its buttons are `Fit` labels.
