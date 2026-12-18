Russian (ru.json): every key except common.back, which falls back to English, with a glossary and notes (ru.notes.md) and a unit check.

**Player-visible:** Russian in the language picker for Settings, the side menu, home, the queue and the Handbook's headings.

**Lane:** light (data, copy and a unit test).

**Changed checks:** none; adds packages/app/test/i18n-ru.test.ts.

**Known:** needs the Cyrillic font PR (claude/i18n-cyrillic-font). With it, the languages guard has 8 misses, all word length: Профиль and Ивенты in the side menu on wide screens, Лавка, кейсы 1 px over, and two Settings help lines one line taller on phones.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
