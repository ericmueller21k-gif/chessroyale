# Russian (ru): notes

## Glossary

Use these words everywhere so later strings stay consistent. We speak to the player as **ты** (casual, as most mobile games do, and
shorter than **вы**). Avoid forms that show the player's gender (write "всё купленное", not "ты купил").

| English | Russian | Why |
|---|---|---|
| HunChess, Classic Gold, boss and character names, the God King | unchanged | the README's rule |
| Chess Town | Шахград | a short, city-like name; "Шахматный город" is too long |
| Boss Battle | Босс-битва | "Битва с боссом" is too long; in a sentence "бой с боссом" is fine; the side menu says "Боссы" to fit |
| boss | босс | |
| Ladder | Лига | "Ладдер" is wider than "Ladder" in pixels and "Лестница" reads as stairs; the game has no leagues, so the word is free |
| Squads | Отряды | |
| Relay | Эстафета | |
| Daily Quests / quests | Задания дня / задания | the side menu says just "Задания" to fit |
| Events | Ивенты | gamer word; "События" is one letter too long |
| Shop | Лавка | "Магазин" doesn't fit "Shop & crates" ("Лавка, кейсы") |
| crate | кейс | what Russian players call loot crates |
| Auto chess | Авточесс | the genre's name among Russian players |
| Handbook | Справка | |
| Language | Язык | |
| music | треки (the toggle), музыка in sentences | "Музыка" doesn't fit "Music" |
| Settings | Опции | "Настройки" is one letter too long |
| Profile | Профиль | |
| Main menu | Главная | |
| Quick chat | Фразы | preset lines; "Быстрый чат" is one letter too long |
| emoji | эмодзи | |
| premove | премув | what players say |
| scoresheet | бланк | бланк записи партии |
| the crowd | толпа | |
| pick (a crowd vote) | выбор | |
| ghost piece | фигура-призрак | |
| square | поле | |
| piece | фигура | |
| pawn | пешка | |
| capture (to take) | взятие (бить) | |
| move | ход | |
| engine | движок | |
| account | аккаунт | |
| sign in / sign out | войти / выйти | |
| guest | гость | |
| online | онлайн | |
| match | матч | |
| cheater | читер | |
| Light / Dark theme | День / Ночь | "Светлая" and "Тёмная" don't fit |
| Classic / Green (board colors) | Песок / Трава | named for their colors like themes; "Обычная" is wider than "Classic" |
| Match device (theme) | Системная | |
| 1 V 1 (heading) | 1 V 1 | Russian players read it as is; "ДУЭЛЬ" and "1 НА 1" are much wider |
| HELP (heading) | ИНФО | "ПОМОЩЬ" doesn't fit |
| Vibration | Вибро | as phones' own settings say it; "Вибрация" is wider |
| Play with friends (menu) | С друзьями | |
| Quick board jump | Сразу к доске | |
| party | пати (feminine: "твоя пати") | the gamer word; short |
| Solo | Соло | |
| Classic (the mode) | Классика | "Классика · на {size}" avoids the number's case ("64 игрока", "100 игроков") |
| Crowd | Толпа | "Толпа · 50 v 50", kept like "1 V 1" |
| Find match | Искать | "Найти матч" is wider than "Find match" |
| Cancel (the search) | Стоп | "Отмена" is wider |
| invite | звать / позвать | |
| real players | люди | "людей меньше {n}" |
| bots | боты | " · 0 ботов" for "Bots off" |
| Handbook contents | Разделы | "Содержание" and "Оглавление" don't fit |
| Privacy policy / Terms of service | Приватность / Условия | |

## Keys that don't fit

- `common.back` is left out, so it shows "Back" in English. "Назад" (5 letters against 4) is the only Russian word for it, and the
  core's check allows nothing longer than the English. If the back button can take one more letter, add `"common.back": "Назад"`;
  an arrow "←" would also work.

## Rewordings to fit

- `common.soon` (the greyed "Bots" option's line): "Ждём" instead of "Скоро" (5 letters against 4). Players read it as "coming".
- `settings.music`: "Треки" instead of "Музыка" (6 against 5). The line under it says it's each boss's theme.
- `settings.playSound`: "Тест {name}" (the play button's screen-reader label): "Слушать {name}" is three letters too long.

## Width, not only letters

Cyrillic letters run wider than Latin ones (ж, ш, ы and ю against i, l, t and f), so a Russian line with fewer letters can still be
wider. In the same font (Inter, 14 px), the widest lines were reworded on Dec 18 until most are within a few percent of the English.
Checked with the languages guard forcing one font on both languages (a local run, Dec 18): only two side-menu labels stay
wider, because Russian has no narrower word for them: Профиль (68 px against Profile's 47) and Ивенты (57 against 49). Ждём, В системе and, in the queue, Уйти, Соло and Ты в очереди are a few pixels wider too; there is no narrower word. The headings in capitals are wider too, but they sit in full-width rows.

The front door's font, Archivo (`public/fonts/archivo.woff2`), has no Cyrillic letters, so every Russian line falls back to the
system font, which has taller lines. Until the game ships a Cyrillic face with Archivo's sizes, `e2e/languages.spec.ts` fails for
Russian on every line, whatever the wording.
