# German (de): notes

We say "du" to the player, as German games do. Chess words are the ones German club and online players use.

## Glossary

| English | German | Note |
| --- | --- | --- |
| HunChess, Classic Gold, the God King, boss names | unchanged | Names stay in English (README). |
| Boss Battle | Bosskampf | |
| Chess Town | Schachdorf | "Schachstadt" is one letter longer than the English. |
| Ladder | Ränge | "Rangliste" is too long. |
| Squads | Trupps | Mode name; the heading is TRUPPS. |
| squad | Trupp | |
| Relay | Staffel | |
| Pairs | Paare | |
| Daily Quests | Tagesziele | "Tagesquests" is a few pixels wider than the English. A quest is a "Ziel". |
| Handbook | Handbuch | The Handbook's title is "HunChess Handbuch": with a hyphen it is 2 px wider than the English. |
| Contents | Inhalt | |
| Privacy policy | Datenschutz | |
| Terms of service | AGB | What German sites call their terms. |
| Events | Events | |
| Shop & crates | Shop, Kisten | crate = Kiste. "Shop & Kisten" is a pixel wider. |
| coins | Münzen | |
| Settings | Setup | "Optionen" and "Einstellungen" are wider than "Settings" in the menu and the title. |
| Profile | Profil | |
| Main menu | Start | "Hauptmenü" and "Startseite" don't fit. |
| match | Match | Online-Match |
| Find match / Cancel | Suchen / Stopp | |
| Unranked | Ungewertet | |
| party | Party | |
| invited | gefragt | "eingeladen" is too long |
| seat (in a lobby) | Platz | |
| game (one chess game) | Partie | |
| move | Zug | |
| premove | Vorzug | Lichess's German word. |
| capture | schlagen | |
| board | Brett | |
| square | Feld | |
| piece | Figur | |
| pawn | Bauer | |
| pick (a player's move choice) | Wahl, wählen | |
| the crowd | die Menge | |
| scoresheet | Spielbogen | |
| rank points (RP) | Rangpunkte (RP) | RP stays. |
| rank | Rang | |
| power-up | Power-up | |
| Quick chat | Kurzchat | "Schnellchat" is too long. |
| guest | Gast | |
| sign in / sign out | anmelden / abmelden | |
| account | Konto | |
| theme (light/dark) | Stil | "Design" is one letter too long for THEME. |
| Light / Dark / Match device | Hell / Dunkel / Wie Gerät | |
| sound | Ton | |
| Auto chess | Autoschach | |
| fair play | Fairplay | |
| cheater | Betrüger | |
| ban | Sperre | |

## Once left out or reworded, now in (Dec 18)

Until Dec 18 the core's checks allowed no key more characters than its English. Eric's Dec 18 rule lets a translation run longer as long
as no box grows (docs/rules/eric.md), so:

- `common.back`: "Zurück" (the back arrow's screen-reader label).
- `settings.themeDark`: "Dunkel", beside "Hell" and "Wie Gerät" (a `Fit` label: it gets a smaller font if it ever wouldn't fit).
- `queue.exit`: "Verlassen", as German games label leaving a queue (a `Fit` label on the Exit button).
- `settings.help`: "HILFE" (was "INFO").
- `settings.signedIn`: "Angemeldet" (was "Verbunden").

## Checks

`packages/app/test/i18n.test.ts` (characters and placeholders) passes. `e2e/languages.spec.ts` (Settings, the side menu and the Handbook at every key
size, measured against English) passes for German. The guard doesn't open the queue yet, so its short labels were measured by hand in
the same font.
