# The game in German, Russian, Brazilian Portuguese, French and Spanish

**The game speaks German, Russian, Brazilian Portuguese, French and Spanish all the way through.** The five translations were finished on their own branches from an older main. This brings them up to today's main in one branch: every text of the game's 38 word folders (5,175 a language) is in all five.

**What changed**
- 304 new English texts, the trade check's 8 among them, are translated, 59 reworded ones are redone, and 102 that English no longer has are out. The 52 texts main added or reworded since Dec 25 are in too.
- Labels that drew under 9 px got a shorter natural word where there is one, and words cut short for space are whole again where they fit.
- A reader who never saw the English went through each language. The worst finds are fixed: "banned for fair play" read as banned for playing fair (four languages), Portuguese said owned champions could come out again, French payment texts could sound as if the payment went through, and Portuguese "missed" moves read as "lost the game".
- Six labels shrink to the English box instead of growing it (`Fit`): the Welcome Chest's "Show odds", the leaderboard's "You" tag, Sign out, the opening screen's mode names, the icon's Draw button, and the profile's chat headings. English looks the same.
- Settings' Install note took a line more than English on computers and Android phones, where the guard never looked. It's reworded, and the guard now measures it.
- GitHub's browser draws letters wider than the machine the texts were first checked on, so its first run was red on 29 of the guard's 86 screens, 27 for text size. Those texts are reworded. The guard can now be run with GitHub's letters (`scripts/github-letters`, `i18n/README.md`).
- Three small fixes in the page: a label that borrows its button's padding no longer makes the button a px narrower than in English, the trade's Ready mark has a width of its own (72 px, English too), and the Forge's odds keep English's rows.
- "Sign in to play online" said guests can play solo against bots. It now says guests can only play the bosses, in English too.

**From now on** whoever adds or rewords an English text adds its five translations in the same PR: a missing one fails `check`. The tutorials' lines, the Handbook's sections, legal pages, characters' speech and admin pages stay English and are outside that check.

**Player-visible:** the five languages, that one English line, and the trade's Ready mark at 72 px.

**Checks changed**
- `packages/app/test/i18n.test.ts`: a text missing from a language was only listed → it fails, for every folder in `i18n/`. The tutorials' folder still only lists them.
- `e2e/languages.spec.ts`: Settings is also measured as any other browser shows it. And the two account cards (Set a password, Confirm your email) were measured wherever the page behind them had scrolled → with it at its top (Eric's yes, Dec 28). Only added lines.
- `e2e/languages-places.spec.ts`: Chess Town and the dungeon's floor were measured while still drawing → once their map is up they stop drawing, and the dungeon waits for its loading view to go. They timed out on GitHub: with no graphics chip, one look at the page took up to 11 s. What's measured is the same.
- `e2e/languages-coins.spec.ts`: the trade's emailed check wasn't measured → its four states are. Only added lines.

**Tests:** on `68ffdcb49`: the typecheck passes, and the languages guard passed on all 86 screens in one run with GitHub's letters, five languages at every key size, no retries. With the plain letters (phones and Macs) 85 of 86 passed in one run, with no text-size miss: "a dungeon minion beaten" was measured before its XP count had run, and passed when run again. With one German text made far too long on Chess Town and one on the dungeon's floor, both screens fail on it, so the guard still catches a fault there. The app's whole test folder (5,240) passed just before main was merged in; after it, the words and 1 v 1 tests ran again. The rest of the e2e suite wasn't run here; this PR's run covers it. Stills: branch `claude/languages-in-stills`.

**Lane:** light (words), plus the small test changes, the labels and the three small page fixes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt3Wn8zXnXHbgzvf3o
