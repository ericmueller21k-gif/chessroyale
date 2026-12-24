# Your party's own card at once, a draw offer that moves nothing, names whole at Rapid

Layout audit findings 119 to 123. Sheets on `stills/layout-fixes-16`: `layout-fixes-16.png` (before and after), `party-card-12-sizes.png`, `1v1-12-sizes.png`.

**What players see**
- **119, "Back to your party":** your party's card shows from the first frame, as this device last knew it, and keeps one size. PLAY is greyed until the server answers. The same goes for home's Party, a reload and the party's link. The "Squads party" card for players without a party no longer flashes.
- **120, phones:** a draw offer keeps one 40 px row with both buttons whole (it was 68 to 88 px high and pushed the chat down).
- **121, phones:** a clock has room for "10:00" from the start, in any font, so names keep one size, and at 360 and 390 px a 16-letter name is whole.
- **122, home with your party in line:** a true sentence over PLAY.
- **123, 320 px phones:** the greetings fit their tiles (8.5 px) and "…'s first move: 19 s" stays on one line (14 px).
- **Long phrases in the 1 v 1's start, phones:** "Defend the king!" and others take two lines in the same tile (up to 10 of the 28 phrases ran out). Stills: `long-phrases.png`.
- **The chat field's hint at 320 px:** "Send a message" and "Message your team" are whole, in smaller words (9 px in a battle, 10.5 in a 1 v 1; 13.3 instead of 14 in a battle at 360 px), sized from the hint's own words, so other languages' message hints fit too. Stills: `chat-hints.png`.
- **"Keep me in the queue" at 320 px** is whole (13 px, was "Keep me in the q…"), in Russian too. Still: `keep-me-320.png`.
- "Invite friends" shows greyed while your friends list loads, also in a private lobby. It used to appear late and move what's under it.

**New text**
- "Bots fill the empty seats in your lobby after 60 s" (`home.squadsPartyHint`). Other languages show it in English until translated.

**Changed checks (old → new)**
- `squads-play.spec.ts`, "the party's first news…": its precondition counted every row of the empty list (0) → counts the people in it (0), because the card now holds four blank rows from the start. What it proves is the same.
- New: `squads-play.spec.ts`, "your party's own card from its first frame, at one size" (phone and computer, normal and slowed).
- New: `ranked-1v1.spec.ts`, "on a phone at Rapid the names keep one size…; a draw offer…; every phrase fits its tile in the start".
- `panel.spec.ts`, "the panel under the board is never empty": now also checks the chat field's hints at 320, 360 and 390 px. Nothing was removed.
- `search-home.spec.ts`, "50 v 50: Exit keeps you queued": now also checks that label at 320 px. Nothing was removed.

**Fonts:** the tiles, the 320 px status line and a draw offer use the device's own font and keep 10% to spare; the tiles and the offer are checked in 10% wider letters. The clock and the chat hint use Archivo, which ships with the game.

**Lane:** targeted (Squads, 1 v 1, home). No server, protocol or stored-data change on the server; the device keeps the last-known party in local storage and drops it when you leave.

**Tested**
- Typecheck; the app's unit tests (4,879 passed), with main 2dd11fbde (#1774) merged in; one conflict, `SquadsParty.tsx`.
- The party and 1 v 1 checks above, the 16-letter-name check and the existing party checks pass. The new checks fail on main as it was before #1769.
- Every key size plus 440x786, 1886x959, 1536x730 and 320x568, light and dark, against main: home has no moved box; in 1 v 1 only the clock and the name's box at 320 and 360 px, and the 320 px status line. The party card is one size from first frame to last at all 12.

**Not fixed here:** at 320 px a 16-letter name in 1 v 1 still ends in dots. In a raid with other players the chat hint is still cut at 320 and 330 px (item 17b).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtuLRnaS75SBkN8G21
