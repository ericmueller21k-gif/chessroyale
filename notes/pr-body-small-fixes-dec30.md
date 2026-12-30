# Seven small leftovers (Dec 30)

Branch `claude/small-fixes-dec30`, one commit each. Decision note: `docs/decisions/2026-12-30-small-fixes.md`.

**What changes for players**
1. The token box speaks their language (it was English in all of them), never more lines than the English for any boss with a token.
2. A failed request says "Something went wrong." with no "(500)". A chat line that didn't go: "That didn't go.", also with no number.
3. The Squads party card keeps its size as an error of one line shows (it grew 27 px). The line's room is always there, in the join form and in a party.
4. The Boss Crate's plate reads BOSS at 8.5 to 10.4 px in the shop (5.3 to 6.3); Daily Quests' 19 px crate leaves the plate out. A crate's
   name starts 20 px down on a phone (12).
5. An invite that comes under a crate's opening keeps its 20 s for when the opening closes.
6. Signing out on a reloaded Settings gives up the lobby seat the page only remembers. A game already begun is let be.
7. The Hidden Boss's lobby is one waiting page from the first frame, going straight in too: the logo, "Waiting for other players", Leave.
   The ordinary lobby's share code, chat and "Start with 1 player" no longer show there.

**Left alone:** the forklift in Grex's shop. Stopping where one blocks you is Eric's Nov 4 design (`2026-11-04-jefferson-home.md`).

**New texts** (five translations each): "You got a/an {boss} token!" and "Spend it at {boss}'s shop in Chess Town." are the same English, now in `i18n/results`.

**Changed checks (old → new)**
- `friends.test.ts`: "Something went wrong (500)." → exactly "Something went wrong."
- `boss-tokens.test.ts` (server): the token box's lines → moved word for word to the app's new `token-words.test.ts`, plus the five languages.
- Added, nothing removed: `friend-toast.test.ts`; in `friends.spec` the card's box before and after an error; in `shop.spec` the plate at 8 px
  or more and the crate's name at 20 px or more; in `signup.spec` the remembered seat; in `hidden-boss-room.spec` the waiting page after a reload.
  (`shop.spec` and `hidden-boss-room.spec` guard rules in `eric.md`: their existing checks are untouched.)

**Lane:** targeted. `impact.mjs` hints full because `account.ts` changes (one error text) and core's `boss-tokens.ts` (two lines of words moved out).

**Tests,** main merged in: typecheck clean; app, server and core units 10,158 passed, 4 skipped; the changed e2e tests and their neighbors 14 passed.
Every key size looked at. Stills: `stills/small-fixes-dec30` (4f1a3ed92).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRtLmrC2mosijy2iScJ
