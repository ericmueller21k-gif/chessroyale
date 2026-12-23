# Languages: the match screens' words in t()

Every player-visible text of 50 v 50, Squads, 1 v 1, Auto Chess, the votes and the end pages now has a key in
`packages/app/src/i18n/{match,crowd,squads,duel,autochess,vote,results}/en.json`. No translations yet. Based on `claude/languages-2-base`, merged in at a78231c03 (merge that one first).

- Texts core and chess write (votes, XP lines, refused taps) keep their English there; `told()` finds the translation by the English.
- A bot's side and a town game's keep "Unranked", "Casual" or the bot's rating on the rank pill (`noRankShown`): the base's new rank words
  have no word for them and would show a raw key.
- Each lazily loaded screen names the areas its words are in.

**Player-visible changes:** none. English was compared before and after: 44 stills behind a game at a phone and a laptop size, same
texts, labels, sizes and places; and live games (solo 50 v 50, Auto Chess with a bot, the Squads, 50 v 50 and 1 v 1 tutorials), same
texts apart from clocks, bot names and what a moment's sample caught. (The live games ran before the base was merged in, the stills after.)
Not compared: a 1 v 1 against a bot (its rank words have a unit test), a real two-player game.

**Not moved:** a boss's own texts inside the shared match screens (job 4), chat, quests and challenges, admins' test controls.

**Changed checks**
- `e2e/languages.spec.ts`: 2 screens → the same 2, plus 14 match screens with a test each (`e2e/languages-match.ts`). The measuring is unchanged,
  now a function both use, the same split as `claude/languages-2-shop`'s. A screen with no translation yet is opened in English at one size
  for missing words. An address with `?` gets `&lang=`.
- `squads-view`: short names measured on the shown word (the table holds keys now). `squads-reward-line`: `NO_REWARD.daily` → `noReward("daily")`, same text.
- `i18n-told` (new): each text from core and chess has its key. Tests that read words load them first; their expected texts are unchanged.

**Lane:** targeted (words only). **Merging:** `ColosseumPage.tsx`'s area list becomes `["colosseum", "match"]`; `languages.spec.ts` keeps both
imports and loops over both lists.

Decision: `docs/decisions/2026-12-23-match-words.md`. Area page: `docs/areas/languages.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtnSh2nyokLDxzDYnU
