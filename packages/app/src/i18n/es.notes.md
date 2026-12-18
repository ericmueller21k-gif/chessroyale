# Spanish (es): notes

Neutral Spanish that players in Spain and Latin America both read easily. We address the player as `tú`. Words that differ by
region are avoided: "teléfono" (not móvil or celular), "PC" (not ordenador or computadora), "en línea". In tight spots we use
"email", which both regions use.

## Glossary

Use these words everywhere, so the same thing always has the same name.

| English | Spanish |
| --- | --- |
| HunChess, the God King, boss names, Classic Gold | stay in English |
| boss | jefe |
| Boss Battle | Contra jefe |
| Battle Tower | Torre de batalla |
| Chess Town | Villa Peón |
| Squads | Squads (Spanish-speaking players use the English word for this mode) |
| Relay | Relevos |
| Pairs | Parejas |
| Crowd (50 v 50) | 50 v 50 as its name; "multitud" as a plain word |
| unranked | amistosa (a friendly game) |
| Contact (the Handbook's section) | Soporte |
| bots | bots |
| Ladder | Tabla |
| Daily Quests, quest | Misiones, misión |
| Handbook | Manual |
| Settings | Ajustes |
| Shop | Tienda |
| crate | caja |
| coin | moneda |
| item | objeto |
| Events (the menu and home card: tournaments) | Copas; "eventos" only as a plain word in a sentence |
| Play with friends (menu) | Con amigos |
| Weekly Cup | (stays as the event's name until the core decides) |
| rank, division, season | rango, división, temporada |
| RP (rank points) | RP |
| ranked | clasificatoria (a ranked game: partida clasificatoria) |
| queue | cola |
| lobby | sala |
| party (friends playing together) | grupo |
| team (50 v 50) | equipo |
| crowd | multitud |
| pick (a player's chosen move) | elección; "jugada elegida" when it needs to be clear |
| move | jugada |
| power-up | potenciador |
| power, ultimate, rage meter | poder, definitiva, barra de furia |
| clock, time control | reloj, ritmo |
| Bullet, Blitz, Rapid | Bullet, Blitz, Rápidas |
| premove | premove (what Spanish-speaking online players say) |
| scoresheet | planilla |
| square, board, piece | casilla, tablero, pieza |
| capture | capturar |
| draw, stalemate, checkmate | tablas, ahogado, jaque mate |
| quick chat | Frases |
| sign in, sign out | entrar, salir |
| guest | invitado |
| fair play, cheater, ban | juego limpio, tramposo, baneo |
| Auto chess | Auto chess (the genre's name, as Spanish players say it) |

Calls made:
- **Chess Town → Villa Peón.** "Villa Ajedrez" (13) doesn't fit "Chess Town" (10). Villa Peón keeps the idea of a chess town and fits.
- **Boss Battle → Contra jefe** (11 = 11). "Batalla de jefes" is 16.
- **Squads stays "Squads".** Spanish-speaking players already call this kind of mode "squads", and "Escuadrones" or "Escuadras"
  don't fit. That leaves "grupo" for a party, the word most big games use in Spanish.
- **Quick chat → Frases** (the preset lines), since "Chat rápido" is one character over.
- **Unranked → Amistosa.** "Amistosa: jugar solo no suma rango" says the game is a friendly one in few letters.
- **Invited → "Faltan: {names}"** (still to join), for both the leader's line and the others'.
- **The crowd queue's title is "50 v 50"**, the name home already uses; "Multitud · 50 v 50" doesn't fit.
- **Ladder → Tabla:** the standings, as people say "la tabla" in sports.
- **Daily Quests → Misiones.** "Misiones diarias" is 16 against 12.
- **Sound → Audio,** so the heading and toggle fit; "Activa Audio" in the music hint names that toggle.
- **Sound rows:** "Move sound" etc. become "Al mover", "Al capturar", "Al revelar" under the AUDIO heading.
- **Random boss → "Al azar"** with the line under it, "un jefe distinto al anterior", saying it's a boss.
- **Events → Copas.** The events are tournaments (the Weekly Cup), and "Eventos" was 9 px wider than "Events" in the desktop menu.
  "Jugar con amigos" was 10 px wider there too, so the menu says "Con amigos".
- **Shop & crates → Tienda.** "Tienda y cajas" is 14 against 13.

## Keys left out (they show the English)

The core's unit check (`packages/app/test/i18n.test.ts`) fails any text with more characters than its English, and these one-word
labels have no Spanish word that short. They're left out of `es.json` so the check stays green, which means a Spanish player sees
the English word. Here is the Spanish for each, ready to add once the check allows it. Most fit the English box in pixels: on Dec 18
I measured Settings at all 8 key sizes, and "Oscuro", "Música", "TABLERO" and "AYUDA" were no wider than "Dark", "Music", "BOARD" and
"HELP".

| Key | English | Spanish | Over |
| --- | --- | --- | --- |
| common.back | Back | Atrás | +1 |
| common.soon | Soon | Pronto | +2 |
| queue.exit | Exit | Salir | +1 |
| settings.themeDark | Dark | Oscuro | +2 |
| settings.music | Music | Música | +1 |
| settings.board | BOARD | TABLERO | +2 |
| settings.help | HELP | AYUDA | +1 |

Every other key is in `es.json` and is no longer than its English. `e2e/languages.spec.ts` (Settings and the Handbook, every key size)
passes for Spanish.
