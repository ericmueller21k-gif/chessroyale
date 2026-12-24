# The Russian translator's final report (Dec 24)

Russian is done: branch claude/lang-ru, sha 0e2019d38c93b700dfd14edcbfdd6cc01a9da5ba. All 4,937 texts in the 38 folders are translated, none left (en.json holds 4,937, not the brief's 4,938). Only ru.json files and ru.notes.md changed.

THREE THINGS FIRST
1. A boss battle in play still shows English in every language. The words are written in the code, so I have no key for them: Play.tsx about 405-500 ("Your move.", "{n}/{n} picked", "Your pick is in.", "Clock stopped.", "Strike called.", "Pick your move.", "Take a duel.", "Boss staggered."), Hud.tsx:113 and :172 ("Move N", "BOSS · move N", "Phase 2"), game.ts:83 ("Reconnecting…").
2. The languages guard is still red in Russian: 1 of 15 front door tests, and in the other four files 14 of 18 match, 8 of 10 places, 12 of 16 shop, 3 of 14 coins (the repo's guard, before the last 8 reworded lines). What's left is the false "pushed" kind waiting on Eric's OK, or labels that need a Fit or box change (below).
3. claude/signup-password conflicts with this branch in home/ru.json and settings/ru.json. Keep its home.lobbiesNeedAccount and settings.emailNote, its new settings.password*/yourEmail* lines, and all my other lines.

TESTS: i18n.test.ts 57/57; typecheck clean in all 8 projects, on the final texts. After the last 8 lines I reran match and places with my private copy of the guard, which has your rule for neighbors; shop and coins were not rerun, since none of their files changed. That copy is not in the repo.

NEED A FIT OR BOX CHANGE (no shorter natural word)
- Ranks: Золото III and the others (1 v 1 search, end pages, scoresheets).
- Блиц 3+2, Рапид 10+5 (1 v 1 vote).
- Squad names Ладьи, Короли, Пешки, Короны (Squads end page).
- "ТВОЙ XP", "УШЛО RP" pay boxes (all end pages). "Партия сдана" is 2-3 px over (50 v 50 resign).
- Odds columns: rarities Обычный, Необычный, Редкий, Эпик, and the champion colors (shop and champion pop-ups), with the rows Твои монеты, Останется, Каждый чемпион, Редчайшие чемпион и цвет.
- Two-color finishes that wrap: Красный и Жёлтый, Опал и Жёлтый, Океан и Шалфей (trade).
- Locker tabs, 1 px on the small window. The dungeon's title, next to its help button.
- A crate's page with its odds open: the bonus item text took one line more at the last look; I shortened it and it isn't in the final miss list.
- Landing page: 2 to 9 px, left as you asked. After sign-up, look at the landing page again in Russian.

FIT LIST: wanted (what's there now)
- Front door: common.squads Отряды (Отряд); home.chessFirst Шахматы прежде всего (Шахматы); signin.continue Продолжить (Поехали); signin.either Вход или регистрация (Вход в игру); signin.newCode Прислать новый код (Новый код); common.level Уровень {n} (Ур. {n}); common.retry Ещё раз (Ещё); landing.readMore Подробнее (Детали); landing.asGuest Играть как гость (Как гость); landing.copyright Авторские права (Копирайт); home.botMatch Матч ботов (Боты); home.moveLeft осталось {left} (ещё {left}); home.noRating Пока без рейтинга (Рейтинг: —); home.crowdSub Шахматы толпой (Одна доска); home.duelSub Обычные шахматы (Один на один); home.squadsSub {n} отрядов по {size} (with ×); home.peopleOnlySub старт при … (от …); queue.difficulty Сложность (Уровень); queue.hidePuzzles Убрать задачи (Без задач).
- Chat, profile, quests, settings: chat.send Отправить (Ввод); chat.lines Фразы (Чат); chat.emojiTitle Эмодзи (Emoji); say.thanks Спасибо! (Спс!); say.have-fun Хорошей игры! (Веселья!); say.nice-move Классный ход! (Красиво!); say.lets-go Погнали! (Вперёд!); profile.openLocker Открыть гардероб (Гардероб); profile.chatChooseLines/Emoji Выбери фразы/эмодзи (К фразам/К эмодзи); profile.stat.best лучшее место (лучшее), .cuts пройдено отсевов (отсевы), .brilliant блестящие ходы (блестящие); quests.title Задания дня (Задания), .weekly На неделю (Неделя), .resetsIn Обновятся через {time} (Ещё {time}), .newIn Новые задания через {time} (Новые через {time}); settings.boardClassic Классика (Песок), .boardGreen Зелёная (Трава).
- Matches: duel.randomBoss Бой с любым боссом (Любой босс); duel.offerDraw Предложить ничью (На ничью); duel.classicChess Обычные шахматы (Шахматы); vote.dragHint Перетащи пешку в зону, чтобы проголосовать (Голосуй: тяни пешку в зону); results.quests ЗАДАНИЯ (КВЕСТЫ); results.xpEarned/rpEarned ПОЛУЧЕНО XP/RP (ТВОЙ XP/ТВОИ RP); results.rpLost ПОТЕРЯ RP (УШЛО RP); results.unranked БЕЗ РЕЙТИНГА (БЕЗ RP); results.bestPlayer Лучший игрок (Лучший); results.winner Победитель (Топ-1); results.coins МОНЕТЫ (МОНЕТ); results.averageLoss Средняя потеря за ход (Сред. потеря за ход); results.pts очк. (оч.); results.outAtMove Вылет на ходу {n} (Вылет: ход {n}); results.scoresheets Бланки предметов (Твои бланки); squads.teamVote Голосование (Голоса); squads.outAt Вылет · {place} ({place} место); squads.nextCaps ДАЛЬШЕ (СЛЕД.).
- Shop: shop.specialOffer ОСОБОЕ ПРЕДЛОЖЕНИЕ (ВЫГОДНО); shop.key and town.crateKeys Ключ от кейса (Ключ); locker.notTradeable Не для обмена (Без обмена); locker.slot.head Голова (Верх), .ride Маунт (Езда); locker.color.royal Королевский (Царский), .inferno Инферно (Пламя); crates.backGo < Назад (< Уйти); crates.levelMeter Уровень (Ур.); crates.signInGet Войди, чтобы получить (Нужен вход); crates.insideTap Нажми на редкость, чтобы увидеть предметы (Нажми на редкость.); champions.random Случайный чемпион (Чемпион наугад); champions.odds Шансы на чемпионов (Шансы); trades.ready Готово (ОК), .notReady Не готово (Ещё нет); scoresheets.yourCoins Твои монеты (Монеты); scoresheets.questDone Задание выполнено! (Задание готово!).
- Places: dungeon.title Праздничное подземелье (Подземелье); tower.next Дальше: этаж {floor} (Этаж {floor}); tower.lostFloors Проиграны этажи (Поражения); tower.floorsCleared Этажей пройдено (Этажей взято); tower.yourClimb Твой подъём (Подъём); tower.newBest Новый рекорд! (Рекорд!); town.hintPhone Нажми туда, куда хочешь пойти (Нажми, куда идти).

KEPT NATURAL, ONLY THE FALSE "PUSHED" MISS (word, screen; keys are the ones showing that word)
- 1 v 1 loss: Поражение (results.defeat), Партия сдана. (duel.whyYouResigned). Поражение also on a boss battle lost and a tower floor lost.
- Squads: Твоя награда: 1 кейс. (squads.gotCrates), Чемпионы, 3–4-е место, 5–8-е место. 50 v 50 vote: Голосование 1 из 3 (vote.step).
- Boss won: Победа над Ginger! (results.bossDefeated). Tower floor lost: Этаж 4 проигран · осталась 1 жизнь (tower.shortLost).
- Shop: Самые редкие предметы, от 0,13% до 0,4%, Если это Mythic Crate (key pop-up); Один случайный чемпион, в случайном цвете, Показать шансы (Champions); Буст монет, Выкл. (Crates); Сундук новичка, Твой приз за все пройденные обучения (Welcome Chest); Мифик · Езда, Галактика · Чистота 85,0% (item card).
- Trades: ТЫ ОТДАЁШЬ, MAYA ОТДАЁТ. Scoresheets at the end page: Взятия ладьёй, Взятые пешки.
I looked at these by eye: both kinds of loss page, the Squads end page and knocked-out card, the vote, the trade page. Not by eye: the shop pop-ups, Champions, Crates, Welcome Chest, item card, scoresheets, boss won and tower pages.

ENGLISH LIST (besides point 1)
- town/shops/shops.ts:486: "Mythic ride" is built from English names (seen in Babur's shop).
- PixelIcon.tsx:158-202: the icon drawing tools' labels (Clear, Color, Brush…) are English.
- match-exit.ts:59 and the won-on-time/carrots/bulbs line at Results.tsx:174 use bossInText, so "the …" would show inside a Russian sentence; bossIn fits.
- champion-on.ts:115: "him"/"her" reach boss.kingTap untranslated (screen-reader label).
- Points show "1.6" with a dot while percentages use a comma.
- Test scenes only: "Game played", the forger quest's "12h"/"4d"; the test lobby's "Test lobby…" line.
- claw.insert and claw.refused say "boss coin" where the rest says "boss token"; Russian says token.
- Counts with no plural forms in English, so Russian had to be worded around them: "{n} new", "{n} days ago", "{n} rounds", results.waitOneIn, crates.finish, boss.struckEvery, boss.carrotsEach, server.santaDay, server.snowmanDay.
- Sign-up branch: it removes these signin texts: needsAccount, tooYoung, ageStep, signUpAsk, either, otherEmail, newHere, continue, iHaveOne, googleAgain, emailUpdates, emailOffers, birthMonth, month, birthYear, year, trialYoung, toJoinLobby, askAge. It rewords googleFailed and trialBody1, and adds about 60 (signin.up.*, confirm.*, card.*, closed.*, passwordOnly, noAccount, signOut). It also removes chat.readOnly, chat.noReport, notices.detailsOnly, town.gateYoung, town.onlineYoung; rewords party.squadsNeedsAccount and home.lobbiesNeedAccount; adds coins.picked, coins.change, home.rankedEmail, profile.nameOnce, profile.nameUsed. The new ones need Russian after it merges.

SEEN BY EYE IN RUSSIAN (phone): the 50 v 50 vote and its settings menu, the boss pick, a boss battle's opening moves (computer too), the Colosseum and its menu, Squads (waiting room, Relay, Pairs, final), Chess Town, Babur's shop and its crate card, the shop, the Forge window, a trade, 1 v 1 search, Auto chess, end pages.
NOBODY HAS SEEN IN RUSSIAN: moves being played in a 50 v 50 and a live 1 v 1; bosses' powers, ults and Last Stand; the Hidden Boss's room; the other bosses' shops; chat panels with their pickers; sign-in after the email; tutorials other than the Welcome Chest, and the tour; passing notices; the server's refusals; friends with data; the Weekly Cup live; install and delete account.

GUESSES FOR A NATIVE SPEAKER: rank names Слава, Величие, Сияние, Жемчуг, Абсолют; горн (Forge); калибровка (placement); жетон совпадения (same-move token); полуход (half); Лига (Ladder); без пары (bye); маунт/Езда (ride); спин, высший спин; Мифик/Эпик/Легенда; чарджбэк; ульта; пати; Топ-1 (Winner); оглушена (dizzy); Суматоха (Scramble Rush); Цейтнот (Time Scramble); Шахград (Chess Town); boss names left undeclined ("Победа над Ginger").

PR TEXT
Title: Russian: every text in the game
Body:
The game's texts in Russian: 4,937 texts in 38 folders, none left in English among them.

**What changed**
- `packages/app/src/i18n/<area>/ru.json` for every area, and the glossary in `ru.notes.md`. No code, styles or English texts.

**What players see**
- With Russian picked, menus, matches, the shop, boss battles, Chess Town and the server's messages are in Russian. Names of bosses, champions, items, crates and boards stay English.
- Still English because the words are in the code: the boss battle's status box and move count, the ride line in Chess Town's crate cards, the icon drawing tools.

**Checks**
- `i18n.test.ts` 57 of 57; typecheck clean.
- The languages guard is still red in Russian: labels with no shorter natural word (ranks, Блиц/Рапид, squad names, rarities, colors, the XP boxes) need a Fit or box change, and some misses are the "pushed a neighbor" kind that waits on Eric's OK.
- Not seen on screen in Russian: bosses' powers, the Hidden Boss's room, sign-in after the email, most tutorials, the server's refusals.

**Changed or removed checks:** none.

**Lane:** light (data only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrgjbj4EXtf2gtHuMQ
