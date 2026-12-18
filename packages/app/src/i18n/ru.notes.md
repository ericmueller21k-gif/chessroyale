# Russian (ru): notes

## Glossary

Use these words everywhere so later strings stay consistent. We speak to the player as **ты** (casual, as most mobile games do, and
shorter than **вы**). Avoid forms that show the player's gender (write "всё купленное", not "ты купил").

| English | Russian | Why |
|---|---|---|
| HunChess, Classic Gold, boss and character names, the God King | unchanged | the README's rule |
| Chess Town | Шахград | a short, city-like name; "Шахматный город" is too long |
| Boss Battle | Босс-битва | "Битва с боссом" is too long; in a sentence "бой с боссом" is fine |
| boss | босс | |
| Ladder | Ладдер | what Russian players call a ranked ladder; "Лестница" reads as stairs |
| Squads | Отряды | |
| Relay | Эстафета | |
| Daily Quests / quests | Задания дня / задания | |
| Events | Ивенты | gamer word; "События" is one letter too long |
| Shop | Лавка | "Магазин" doesn't fit "Shop & crates" |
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
| Match device (theme) | Системная | |
| 1 V 1 (heading) | ДУЭЛЬ | "1 НА 1" is one character too long |
| HELP (heading) | ИНФО | "ПОМОЩЬ" doesn't fit |

## Keys that don't fit

- `common.back` is left out, so it shows "Back" in English. "Назад" (5 letters against 4) is the only Russian word for it, and the
  core's check allows nothing longer than the English. If the back button can take one more letter, add `"common.back": "Назад"`;
  an arrow "←" would also work.

## Rewordings to fit

- `common.soon` (the greyed "Bots" option's line): "Ждём" instead of "Скоро" (5 letters against 4). Players read it as "coming".
- `settings.music`: "Треки" instead of "Музыка" (6 against 5). The line under it says it's each boss's theme.
- `settings.playSound`: "Тест {name}" (the play button's screen-reader label): "Слушать {name}" is three letters too long.
