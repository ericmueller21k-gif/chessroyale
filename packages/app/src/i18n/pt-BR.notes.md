# Brazilian Portuguese (pt-BR) notes

## Glossary

Use these words everywhere so the game reads the same on every screen. Casual "você", the way Brazilian games talk to players.

| English | pt-BR | Note |
|---|---|---|
| HunChess, God King, boss and character names, Classic Gold | (unchanged) | README: never translated |
| Chess Town | Vila Peão | "Cidade do Xadrez" can't fit 10 characters; players walk around town as pawns |
| Boss Battle (the mode) | Chefões | |
| boss | chefe | "chefão" for emphasis only |
| Random boss | Surpresa | |
| Ladder | Tabela | what Brazilians call standings |
| Squads (the mode) | Times | |
| squad | time | |
| team (50 v 50's sides) | equipe | kept apart from "time" (a squad) |
| Relay | Revezamento | |
| Pairs | Duplas | |
| Daily Quests | Missões | "Missões diárias" where room allows |
| Handbook | Manual | |
| Settings | Ajustes | "Configurações" is too long |
| Shop | Loja | |
| crate | caixa | |
| coins | moedas | |
| key (crate key) | chave | |
| Events | Copas | "Eventos" and "Agenda" measure wider than "Events"; today's events are cups. A non-cup event later may need a new key |
| Weekly Cup | Copa Semanal | |
| Ranked | Ranqueada | |
| rank / rank points (RP) | rank / pontos de rank (RP) | |
| queue | fila | |
| party | grupo | |
| seat | vaga | |
| Find match | Buscar | |
| Cancel (a search) | Parar | "Cancelar" is 8 characters to 6 |
| Default (the queue's bots-on option) | Padrão | |
| Bots off | Sem bots | |
| bots | bots | |
| Unranked | Casual | |
| Classic (the mode) | Clássico | |
| Crowd (the mode) | Povo | "Multidão" is too long beside "· 50 v 50" |
| lobby | sala | |
| Quick chat | Frases | "Chat rápido" is 11 characters to English's 10; the profile's "Quick chat and emoji" is "Frases e emoji" |
| scoresheet | planilha | the Brazilian chess word |
| move | lance | |
| check / checkmate | xeque / xeque-mate | |
| stalemate | afogamento | |
| draw | empate | |
| castling | roque | |
| pawn / knight / bishop / rook / queen / king | peão / cavalo / bispo / torre / dama / rei | |
| square | casa | |
| board | tabuleiro | the Settings heading BOARD is JOGO: TABULEIRO is 9 characters to 5 |
| clock | relógio | |
| premove | premove | what Brazilian players say |
| engine | motor | "Ligando o motor…" for "Loading the engine…" |
| bullet / blitz / rapid | bullet / blitz / rápida | |
| power-up | power-up | |
| ultimate / rage meter | ultimate / barra de fúria | |
| guest | convidado | |
| sign in / sign out | entrar / sair | |
| device | aparelho | |
| fair play | fair play | common in Brazil (from soccer) |
| cheater | trapaceiro | |
| ban | banimento | |
| report (a player) | denunciar | |
| email | email | |

## Measured, not only counted

Characters alone aren't enough: Portuguese letters run wider than English ones, so a string with fewer characters can still wrap. Every
string was measured in the game's font against its English, and Settings and the side menu were rendered at all 8 key sizes in both
languages: no text element in pt-BR is wider or taller than its English one, or wraps onto more lines. That's why "Play with friends"
is "Jogar em grupo" and three Settings explanations were cut down.

## Keys left out (they show the English)

The core's unit check (packages/app/test/i18n.test.ts) fails any string with more characters than its English, even where the
render check shows it fits. These labels have no Portuguese word that short, so they're left out and the English shows. If the
director lets the render check decide for short labels, put these back:

| Key | English | pt-BR | Characters |
|---|---|---|---|
| common.back | Back | Voltar | 6 > 4 (not on a translated screen yet) |
| common.soon | Soon | Em breve | 8 > 4 (not on a translated screen yet; "Logo" reads as a brand logo) |
| settings.themeDark | Dark | Escuro | 6 > 4 (a segmented button with room) |
| settings.music | Music | Música | 6 > 5 (a switch row with room) |
| settings.help | HELP | AJUDA | 5 > 4 (a heading with room) |

Shortened to fit: the three sound pickers sit under the SOUND heading, so they're "Lance", "Captura" and "Revelação" without "Som de".
"Board colors" is "Cores" under the board heading. "Show my flag" is "Bandeira" (a switch). "Random boss" is "Surpresa".
