# The game in German, Russian, Brazilian Portuguese, French and Spanish

**The game speaks German, Russian, Brazilian Portuguese, French and Spanish all the way through.** The five translations were finished on their own branches from an older main. This brings them up to today's main in one branch: every text of the game's 38 word folders (5,141 a language) is in all five.

**What changed**
- 304 new English texts, the trade check's 8 among them, are translated, 59 reworded ones are redone, and 102 that English no longer has are out.
- Labels that drew under 9 px got a shorter natural word where there is one, and words cut short for space are whole again where they fit.
- A reader who never saw the English went through each language. The worst finds are fixed: "banned for fair play" read as banned for playing fair (four languages), Portuguese said owned champions could come out again, French payment texts could sound as if the payment went through, and Portuguese "missed" moves read as "lost the game".
- Five labels shrink to the English box instead of growing it (`Fit`): the leaderboard's "You" tag, Sign out, the opening screen's mode names, the icon's Draw button, and the profile's chat headings. English looks the same.
- Settings' Install note took a line more than English on computers and Android phones, where the guard never looked. It's reworded, and the guard now measures it.
- "Sign in to play online" said guests can play solo against bots. It now says guests can only play the bosses, in English too.

**From now on** whoever adds or rewords an English text adds its five translations in the same PR: a missing one fails `check`. The tutorials' lines, the Handbook's sections, legal pages, characters' speech and admin pages stay English and are outside that check.

**Player-visible:** the five languages, and that one English line.

**Checks changed**
- `packages/app/test/i18n.test.ts`: a text missing from a language was only listed → it fails, for every folder in `i18n/`. The tutorials' folder still only lists them.
- `e2e/languages.spec.ts`: Settings is also measured as any other browser shows it. Only added lines. ERIC-LINE
- `e2e/languages-coins.spec.ts`: the trade's emailed check wasn't measured → its four states are. Only added lines.

**Tests:** the words tests (83) and the typecheck pass. The languages guard's 86 screens were measured in all five languages at every key size. RESULT-LINE

**Lane:** light (words), plus the small test change and the five labels.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtnGXsfP9u5UEav24e
