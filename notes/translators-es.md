# The Spanish translator's final report (Dec 24)

Spanish is done: claude/lang-es at 4ac4d530265d56133c64b6bcdf3e9682d128ff38, all five batches pushed, no PR opened.

DONE: all 38 areas, 4,811 texts or so (every key in every en.json). None left. Only es.json files and es.notes.md changed.

CHECKS
- i18n.test.ts 57 passed, typecheck clean, both on the last commit.
- The full languages guard ran once in Spanish: 50 of 73 passed. I fixed or put back the words behind several misses and re-ran those screens (15 of 15, plus the resign, cut and away end pages). I did not repeat the full 73 on the last commit.
- So the PR's e2e will be RED on the screens below until the Fits land or Eric OKs the guard change.

1) REAL MISSES NO SPANISH WORD FIXES (core)
- Place box on 50 v 50's ranked and "moves not checked" end pages (.pod-you-place / .pod-you-mid): "41.º" is narrower than "41st", so the middle grows 6 to 8 px.
- Odds chips: rarity names (Épico) in crate and key pop-ups; color names in the champion pop-up.
- Locker tabs on tablets and wider: Cabeza, Montura, Tableros, Campeones.
- Squads' names: the rows (.sq-row-pos) grow with any narrower name, so they stay English (Rooks, Knights, …). Wanted: Torres, Caballos, Alfiles, Damas, Reyes, Peones, Torreones, Coronas.

2) MISSES I READ AS FALSE (your rule: only its own words are wider, its place holds). These passed a local copy of the guard with that rule added:
- champions.showOdds "Ver probabilidades", champions.inColor "en un color al azar" (Champions tab, pop-up, odds)
- crates.oddsEtchings "Grabados más raros", crates.oddsOfEach "{chance} cada uno" (Forge window, bundle)
- crates.oddsAlways "Siempre Trascendente" (key pop-up)
- crates.coinBoost "Bono de monedas" (Crates)
- tutorials.chest "Cofre de bienvenida", crates.chestBlurb (Welcome Chest)
- crates.signInGet "Entra para recibirla" (Welcome Crate)
- the item card's "Mítico · Montura"
Not proven: "Grabados más raros" was still flagged once by that copy.

3) FIT LIST (key: wanted / in now)
Front door: home.chessFirst "Primero el ajedrez" / Es ajedrez. chat.lines "Frases" / Chat. chat.say.have-fun "¡A divertirse!" / ¡Disfruta!. chat.say.nice-move "¡Buena jugada!" / ¡Buena!. chat.say.wow "¡Wow!" / ¡Oh!. chat.say.thanks "¡Gracias!" / Gracias. quests.weekly "Semanal" / 7 días. quests.streakDays "Racha de {n} días" / Racha de {n}. profile.edit "Editar nombre e icono" / Editar perfil. profile.openLocker "Abrir armario" / Ver armario. signin.either "Entra o regístrate" / Entra o únete. signin.continue "Continuar" / Continúa. landing.asGuest "Jugar como invitado" / Como invitado.
Queue, 1 v 1: common.retry "Reintentar" / Otra. queue.difficulty "Dificultad" / Nivel. queue.hidePuzzles "Ocultar problemas" / Ocultar. duel.offerDraw "Ofrecer tablas" / Pedir tablas. duel.classicChess "Ajedrez clásico" / Ajedrez puro. duel.downloadPgn "Descargar PGN" / Descarga PGN. duel.whyCheckmate "Jaque mate." / Mate. The Rapid buttons "Rápidas" / Rapid.
End pages: duel. and results.victory "¡Victoria!" / Victoria; .defeat "Derrota" / Caíste. results.coins "MONEDAS" / TOTAL. results.quests "Misiones" / Misión. results.rpEarned "RP GANADOS" / GANAS RP. results.rpLost "RP PERDIDOS" / PIERDES. results.lostPerMove "−{n} por jugada" / −{n} por turno. results.averageLoss "Pérdida media por jugada" / Pérdida media / jugada. results.scoresheets "Planillas de objetos" / Planillas. results.youResigned "Te rendiste" / Te has rendido. results.partWin "Victoria" / Win. results.partPlay "Jugar" / Jugó. results.outAtAMove "Fuera · por jugada" / Salida, pérdida. results.outAtMove "Fuera: jugada {n}" / Fuera: jug. {n}. results.moveOf "Jugada {n} de {of}" / Vista {n} de {of}. results.bestIs "mejor {best}" / era {best}. results.bossDefeated "¡Venciste a {boss}!" / ¡Cayó {boss}!. results.crowdBeat "¡La multitud venció a {boss}!" / ¡Vencimos a {boss}!. squads.outAt "Fuera · {place}" / KO · {place}.
Matches: match.moveN "Jugada {n}" / Jug. {n}. match.cutIn "corte en {n}" / corte: {n}. match.knockouts "Cortes" / Eliminados. squads.voteStart "¿Cómo empiezan los tableros?" / ¿Cómo se empieza?. autochess.buyXp "Comprar XP" / Más XP. autochess.reroll "Cambiar" / Otras.
Shop: shop.specialOffer "OFERTA ESPECIAL" / EN OFERTA. shop.key "Llave de caja" / Llave. shop.priceRow "Precio" / Vale. shop.after "Te quedarán" / Final. shop.yourCoins "Tus monedas" / Tu saldo. crates.pickNone "Elección de caja de jefe" / Elegir caja. crates.oddsRarest "Objetos más raros" / Más raros. trades.held "Intercambiable el {day}" / Libre el {day}. locker.trade.yes "Intercambiable" / Transferible.
Tower: tower.floorReached "Piso alcanzado" / Piso final. tower.newBest "¡Nueva marca!" / ¡Récord!. tower.climbOver "Fin de la subida" / Se acabó. tower.livesLeft "{n} vidas más" / {n} vidas.

4) ENGLISH LIST
Still English on a Spanish screen:
- Hud.tsx:172, "BOSS · move 3" (and "phase 2").
- The boss dock: "Your move.", "The boss is thinking…" (it alternates with "El jefe piensa…"), "{boss} plays e5".
- Squads votes: "How fast? en 2…" and "How do the boards start? en 2…". I didn't trace where they come from.
- scene-views.tsx:75 says "Game played"; the game's own label is results.partPlay, so only the stills are wrong.
Can't be translated as built:
- boss.kingTap: {him} arrives as the English word him or her.
- quests.streakDays has no plural forms ("Racha de 1 días").
Two names for one thing: "Transcendent spin" and "top-spin items".

5) SEEN ON SCREEN (stills, mostly 390 × 844): 13 boss battles' first moves, 50 v 50 against bots (votes, play, chat, menu, resign; phone and 1366), Squads' relay and final, Auto chess's shop and round result, the Colosseum, the town with two shops' insides and the walk-up's hall.
NOBODY HAS SEEN: a shop counter's buying panel; the Hidden Boss's room past the hall; ultimates, Last Stand and most boss powers' banners; Squads' Dúos, Mercenary and sudden death; a 1 v 1 being played (draw offers, rematch); Auto chess's later rounds; sign-in after the email; the notices that come and go; the tutorials other than the Welcome Chest; almost all of the server's 306 lines.

6) FOR A NATIVE SPEAKER: Caíste (Defeat), equipo for both team and squad, armario, planilla, Villa Peón, PV (HP), Bye, fijar (lock in), Pedir tablas, Transferible / Intransferible, contracargo, "Puro 85%", Otras (reroll), ¡Ni nevando!, "Añadir a pantalla de inicio" (Safari's wording), and the power names ¡MAMUTAZO!, ¡ÁRBOL VA!, ¡PASTEL!, ¡BOLAZO!, ¡FUEGO! (the western DRAW!), ¡ÑAM!, Nana, Dado.

PR TEXT
Title: Spanish: every text in the game

Every text in `packages/app/src/i18n` now has its Spanish: 38 areas, from the front door to the server's lines.

**What changed**
- `es.json` in each area, with the same keys and holes as the English.
- `es.notes.md`: the glossary (one English word, one Spanish word) and the calls made.
- It speaks to the player as "tú" and avoids "ustedes" and "vosotros", so it reads naturally in Latin America and Spain.

**What a player sees**
- With Spanish chosen, the menus, matches, shop, boss battles, places and refusals are in Spanish. English is unchanged.
- Names of bosses, items, crates and boards stay English, and so do Squads' team names for now.
- Characters' speech, the Handbook, legal pages and the tutorials' own words are not part of this.

**Checks**
- `i18n.test.ts` (57) and the typecheck pass.
- The languages guard still fails in Spanish on some shop, Locker and 50 v 50 end pages. The boxes there need a `Fit` or a fixed width, or the guard counts a title that only grew in place.
- Looked at on screen: boss battles, 50 v 50, Squads, Auto chess, the Colosseum and the town.

No test checks changed or removed.
Light lane: data only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrphpN95U7UkT6B1Yx
