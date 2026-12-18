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
| Daily Quests | Tagesquests | German players say "Quests". |
| Handbook | Handbuch | |
| Events | Events | |
| Shop & crates | Shop & Kisten | crate = Kiste |
| coins | Münzen | |
| Settings | Optionen | "Einstellungen" is too long; games say "Optionen". |
| Profile | Profil | |
| match | Match | Online-Match |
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
| Light / Dark / Match device | Hell / Dunkel / Wie Gerät | "Dunkel" waits for room: see below. |
| sound | Ton | |
| Auto chess | Autoschach | |
| fair play | Fairplay | |
| cheater | Betrüger | |
| ban | Sperre | |

## Keys that don't fit

The core's check counts characters and allows none over the English, so:

- `common.back` (Back, 4): left out, so it shows "Back". The German word is "Zurück" (6), and no shorter one means the same. Fix: give
  the back button room for 6 characters, or make it an arrow with "Zurück" as its label for screen readers.
- `settings.themeDark` (Dark, 4): left out, so it shows "Dark" beside "Hell". The German word is "Dunkel" (6). Fix: let the three theme
  buttons share one width (German's three, "Wie Gerät", "Hell" and "Dunkel", are shorter in total than English's), then add "Dunkel".
- `settings.help` (HELP, 4): "INFO". "HILFE" is 5. INFO reads naturally above the Feedback link.
- `settings.signedIn` (Signed in, 9): "Verbunden" ("connected"), above "Google · your email". "Angemeldet" is 10.
