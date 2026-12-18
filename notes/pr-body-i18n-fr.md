**Languages: French (fr)**

**What changed:** the French strings (packages/app/src/i18n/fr.json) and a glossary with notes (fr.notes.md). Every key is in, using "vous" throughout, except 10 left out (below). Words were chosen to fit in pixels as well as characters: Settings and the Handbook were measured against English at every key size, and anything that ran wider was reworded. Also a unit check that fr.json has every key but the 10 left out (packages/app/test/i18n-fr.test.ts).

**Player-visible:** picking Français shows the side menu, Settings, the queue and the Handbook's headings in French. 10 short labels stay in English for now (Back, Soon, Music, BOARD, SQUADS, Sign out, Leave, Cancel, Exit, Leave the party), because the character check allows no French word that short. Their French is ready in the notes.

**Lane:** light (data and copy only; no code besides the test).

**Tests:** i18n.test.ts and i18n-fr.test.ts pass. e2e/languages.spec.ts with French, phone, Settings and the Handbook at every key size: passes. The queue has no scene yet, so its French is checked by character count only.

**Changed checks:** one new unit test, i18n-fr.test.ts. No checks changed or removed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
