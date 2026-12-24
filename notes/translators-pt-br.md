# The Brazilian Portuguese translator's final report (Dec 24)

Brazilian Portuguese is written: all 4,937 texts in the 34 areas, none left. Branch claude/lang-pt-br, sha 26fd4667c, 6 commits on top of claude/languages-ready. Only pt-BR.json files and pt-BR.notes.md changed. No PR opened.

CHECKS
- i18n, i18n-vars and i18n-told tests: 67 passed. Typecheck passes. No CI has run on the branch.
- The layout guard is NOT fully green. Last runs: front door 15 of 15 passed (batch 1, not rerun since); matches 6 passed, 12 failed; shop and coins 14 passed, 16 failed; places 3 passed, 7 failed.
- Most of what's left matches your "neighbor has only its own words" case, or is a box filling room a shorter neighbor left. I did not check every one by eye. Please look at these:
  - "Ouro III" is 1-2 px wider than "Gold III" (end pages). Real; needs Fit.
  - champions' pop-up: color names and chance chips, +5 to +33 px
  - raid end page: "Os jogadores mais perigosos da partida", +32 px
  - tower loss: "Próximo: andar 5 · 1 chefe · rating 640", +35 px; "XP GANHO" and that line are flagged as reaching out (looked fine at 3 sizes)
  - item card: "Galáxia · Pureza 85,0%", +11 px
  - inventory: "Não" beside "Boost", +11 px
  - crate page and bundle: "Épico", +7 px
  - 50 v 50 end page: "Perda média por lance", +24 px

KEPT NATURAL DESPITE A "PUSHED" MISS (key, word, screen)
- duel.defeat / results.defeat "Derrota": 1 v 1, boss and tower losses. Boss and tower seen, centered; the 1 v 1 loss page not looked at.
- duel.whyYouResigned "Você abandonou.": 1 v 1 loss
- "Ginger venceu": boss loss (seen)
- tower.shortLost "Andar 4 perdido · resta 1 vida": tower loss (seen)
- champions.one / inColor / showOdds: Champions (seen)
- scoresheets.questDone "Missão completa!": Item Forger. Not looked at.
- Welcome Chest title and its line "Prêmio por terminar todos os tutoriais". Not looked at.

FIT LIST (key: wanted word, now used)
Front door: home.chessFirst Xadrez primeiro (Xadrez 1º); common.invite Convidar (Chamar); friends.unblock Desbloquear (Liberar); quests.weekly Semanal (7 dias); landing.asGuest Jogar como convidado (Sem conta); common.you Você (Eu); chat.lines Frases (Falas); profile.edit Editar nome e ícone (Nome e ícone); profile.openLocker Abrir armário (Ver armário); home.botMatch Partida de bots (Só bots); home.moveLeft Lance {n} (L{n}); chat.offLine O chat está desligado. (Sem chat.); quests.title Missões diárias (Missões); signin.either Entre ou crie uma conta (Sua conta).
Matches: common.tier.gold Ouro (no shorter word); common.retry Tentar de novo (Bis); queue.hidePuzzles Ocultar problemas (Esconder); queue.difficulty and home.difficulty Dificuldade (Nível); results.bestPlayer Melhor jogador (Destaque); results.winner Vencedor (Nº 1); results.lostPerMove perdeu {n} por lance (−{n} por lance); results.outAtAMove (Saída · perda); results.coins MOEDAS (TOTAL); results.countsLoss and squads.countsLoss Conta como derrota. (É uma derrota.); results.rpLost RP PERDIDO (SEU RP); results.partWin/partDraw Vitória/Empate (Vit./Emp.); results.quests Missões (Metas); results.youResigned and squads.youResigned Você abandonou (Você desistiu); match.knockouts Mata-mata (Cortes); match.cutIn corte em {n} (cai em {n}); squads.nameRooks Torres (Torre), nameKnights Cavalos (Corcéis), nameTowers Castelos (Fortes); squads.roundOne/Two Rodada 1/2 (1ª/2ª fase); squads.relay Revezamento (Rodízio); squads.teamVote Voto do time (Votação); duel.offerDraw Propor empate (Empatar?); duel.rapid and vote.rapid Rápida (Rapid); duel.classicChess Xadrez clássico (Xadrez puro); autochess.inviteFriend Chamar um amigo (Com um amigo).
Shop: crates.transcendent and scoresheets.tier.transcendent Transcendente (Supremo); shop.specialOffer Oferta especial (SUPER OFERTA); shop.yourCoins Suas moedas (Saldo); trades.ready Pronto (Certo); trades.notReady Não pronto (Espera); locker.slot.head Cabeça (Topo), slot.face Rosto (Cara), slot.ride Montaria (Sela), tab.boards Tabuleiros (Mesas); locker.color.midnight Meia-noite (Noite); crates.coinBoost Boost de moedas (Boost); crates.purityBand Pureza (Puro); crates.rideLine Ouro e preto HunChess (Ouro e preto).
Places: tower.floorReached Andar alcançado (Andar final); tower.floorsCleared Andares vencidos (Vencidos); tower.endRun Terminar jornada (Terminar); tower.lostFloors Derrotas nos andares (Quedas).

ENGLISH LIST (still English on a Portuguese screen, or can't be worded as built)
- Battle in play: "Your move." (Play.tsx:469), "BOSS · move 2" and "phase 2" (Hud.tsx:172), "{boss} plays {move}" (Boss.tsx:99), "Move 2" in the computer's boss bar.
- "TOWN" and "DUNGEON" headings over the computer's right column.
- Shop seal's speech and the tower's wall signs (SHOP, FRONT DESK, BEST FLOORS): maybe meant to wait with the characters' speech.
- boss.kingTap fills {him} with English "him"/"her" (screen readers only).
- quests.streakDays has no counted form, so dia/dias can't be written.
- scene-views.tsx "Game played" (test scene) and Squads' "Cheat lines" (test tool).

SEEN ON SCREEN (3 key sizes: small phone, phone, tablet across): Auto chess meeting, 50 v 50 board, menu and end page, Squads vote and end page, Mercenary shop, Relay, trade, champions' odds, shop, the start of a boss battle, Colosseum, tower desk and shop, tower loss and climb over, boss loss, the dungeon's floor, inside Ginger's shop.

NOBODY HAS SEEN
- server: every line. boss: nearly all power banners and dock lines, Lights Out, Scramble Rush, Chandy's Dodge, the Dice Block, the Hidden Boss.
- town: his room, the shops' buy cards, table cards. dungeon: the wall, presents, the end. tower: party climbs, items in use.
- coins: checkout and refund windows beyond what the guard opens. trades: the final confirm.
- 50 v 50 cut pages, finals and duel banners, watching; 1 v 1 in play; Squads blocks, Armageddon and final vote; Auto chess after the meeting.
- Profile with matches, public profile, chat panels, notices, the sign-in code step, Weekly Cup states, walkthrough slides, ranks sheet, account deletion.

FOR A NATIVE SPEAKER: Exemplar (Paragon), Provisório (Placement), série, "Curtam!", "Só por cima de mim!", "Que gelada!", Bis (Retry), Destaque, Rodízio, Corcéis, "Empatar?", Cortes, Supremo, Sela, "já era!", Apuro de Tempo, Arrumação, Pancada Mamute, Serra Geral, Bloco-Dado, Cantiga, jornada/subida, peão travesso, and "Santa" left in English (it means a female saint in Portuguese). Also the refund, chargeback and age texts: I reread coins and trades against the English and found no change of meaning.

PR TEXT
Title: Brazilian Portuguese: every text
Body:
## What changed
Every text in `packages/app/src/i18n` now has Brazilian Portuguese: 4,937 texts in 34 areas, one `pt-BR.json` beside each `en.json`. The glossary and the choices behind it are in `pt-BR.notes.md`.

## What players see
With Português (Brasil) picked, the menus, matches, shop, boss battles, places and server messages are in Portuguese. Still in English for now: the Handbook's sections, the legal pages, the characters' speech, the tutorials' lines, and a few battle lines typed in the code ("Your move.", "BOSS · move 2").

## Checks
- Light lane: data only, no code. No test checks changed or removed.
- i18n tests: 67 passed. Typecheck passes.
- The languages layout guard still reports misses on the match, shop and places screens. Some labels need `<Fit>`, and other misses come from a neighbor that is only longer or shorter in its own words. The list is with the director.
- Looked at by eye at three key sizes for about 20 screens. The server's messages and most boss power banners have not been seen on screen.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrrHa9r5gzinAri1Mc
