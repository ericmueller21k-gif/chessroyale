# Trim the account screens' words: Settings, profile, friends, Squads party, chat, ladder, Forge

Eric: "a full sweep of things that can be just trimmed from a text standpoint … just ask yourself, is this redundant?" Lane: light (words, and one line of CSS for the fix below). One commit a screen, so any line can come back alone. **All 36 cuts, before and after:** `notes/tight-words-account.md` on `claude/director-notes`. The ones you notice most:

| Screen | Before | After |
|---|---|---|
| Settings | A heading QUICK CHAT over one switch called "Quick chat" | Heading gone, the switch sits under CHAT |
| Settings, Sound and Language | "Every sound in the game." and "The language of the game's menus and text." | gone |
| Settings, Account | "Purchases: what you've bought and each order number ›" (and two rows like it) | "Purchases ›" |
| Chat, off | "Chat is off." over the Turn on chat button, with the field saying it too | gone over the button |
| Squads party | "Up to 4 friends play in one squad. Share the code or the link." (it's you and 3 friends) | gone |
| Friends | "wants to be friends" under each name in FRIEND REQUESTS | gone |
| Ladder, empty | "Nobody is on the ladder yet. Finish your placement games in 1 v 1 to be the first." | "Nobody is on the ladder yet." |
| Profile | "Settings: sound, the board, quick chat, how to play, your sign-in ›" | "Settings ›" |

**Also fixed:** on a phone, tapping "Turn on chat" in the chat did nothing the first time, because its "Turn on chat?" notice opened behind the chat. It opens over the chat now.

**Translations:** the cut lines are gone from Settings in all five languages. Spanish for Animations is one word shorter, "Cada elección es una pieza fantasma en su casilla.", because the shorter one wrapped on a big phone.

**Changed checks** (none guards a rule in `eric.md`; `home-layout.spec.ts` holds the Back guard, which is unchanged):
- `front-door.spec.ts`: Settings' headings, twice: with "QUICK CHAT" → without it.
- `friends.spec.ts`, twice: the request row contains "wants to be friends" → the row is visible.
- `global-chat.spec.ts`, four checks: the text "Chat is off." → the "Turn on chat" button.
- `home-layout.spec.ts`, the 1024 to 1279 px lobby: the header's and the field's words are whole → the field's (the header's line is gone).
- `shop-words.test.ts`: the Item Forger's line without "Here's what you got:".
- Added: `global-chat.spec.ts`, "a phone's chat turns on from the chat itself" (it failed before the fix).

**Tests here:** typecheck, 11 unit files (224 tests), and the touched e2e tests: Settings, friends, global chat, match chat, lobby chat, install, sounds, account delete, the 1024 px lobby, and the languages guard on Settings. The guard failed once on the Spanish line and passes now. Settings, profile, friends, the Squads party, chat and the ladder were looked at in all eight key sizes; the Forge at two. Stills: branch `stills/words-account`. Note: `docs/decisions/2026-12-24-words-account.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv667tbH71yzpxvFwV
