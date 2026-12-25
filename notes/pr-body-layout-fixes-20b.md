Nine small layout fixes: the raid's end page after a Last Stand, the Battle Tower's end pages, the players' list on phones, the claw machine, item scoresheets, and the friends and party screens.

**What a player sees**
- **A raid's end page after a Last Stand:** Home stays on the screen on a computer and on a tablet held across. It was 134 to 182 px below the bottom (the Stranger with every reward) and is now about 10 px inside. The gaps, quests and Last Stand card are tighter, and the left column is a little smaller; the boss and your pawn keep 89% of their size (97% with a chat). Raids without a Last Stand, phones and upright tablets are unchanged.
- **The Battle Tower's end pages on a phone under 340 px wide:** your pawn stood 20 to 25 px past the right edge at 320 px and the page scrolled sideways. The bosses and your pawn now get smaller together, by what's missing (up to 8%). From 360 px up nothing changes.
- **The players' list on a phone** has its full height from the first frame as a battle begins or comes back after a reload. It used to open from one row (three in a 50 v 50) in half a second. Later changes still slide.
- **Claw machine:** the tokens you hold come first. The order is set as the machine opens, so nothing jumps as you spend one. A mouse's wheel moves the row.
- **Item scoresheets:** an etching's name is whole on the end page's window and an item's card. "In game" goes under it, and a long name gets smaller or takes two lines. The rows and windows keep their size.
- **Invite friends:** the room for "Invited. The invite lasts 10 minutes." is there from the start, so Invite moves no row.
- **Friends page:** requests already waiting as it opens are on top. One that comes in while it's open goes under the lists, as before.
- **16-letter names** are whole on a party member's "Waiting for …" button, on your card beside a queue and on a friend request, never under 11 px.
- **In someone else's 50 v 50 party** on a computer, the card names the leader ("With Gwen"). In a party of two it said "Just you".

**Calls made**
- The raid's coin strip keeps its height: a shorter one made its boost tag touch the line under it.
- A crate etching that needs two lines and "In game" makes its own row about 32 px instead of 22, because text can't go under 11 px.
- The Friends sheet is a little taller from the start, by the line it keeps room for.

**Changed checks:** no existing check changed. Nine new ones: two in `boss-result.spec.ts` (the raid after a Last Stand; the tower's end pages at 320, 340 and 360 px), `claw.spec.ts` (token order, the wheel), `scoresheets.spec.ts` (names whole, rows 22 px), and two in `friends.spec.ts` (requests on top and nothing moving; Invite moving nothing and names whole), two in `crowd.spec.ts` (the list's height in its first five frames, in a raid and a 50 v 50) and `party-line.test.ts` (who the card names). Each fails without its change.

`docs/rules/eric.md` gets one line, no rule in it changed: the quests card taking its rows as they come is Eric's own exception (Nov 26).

**Tests run on this code:** all 5,013 unit tests of the app, and `boss-result` on phone and computer. In WebKit 26 beside Chromium: the tower's end pages at five sizes and a raid's after a Last Stand at four, the changed sizes the same in both. On the commits before the last merge: `friends`, `claw` and `scoresheets` on phone and computer. Before that: `home-layout` and the two new `crowd` checks. CI runs on the pull request.

**Seen, not changed:** in Safari on a computer, the boss and your pawn on a raid's end page are another size than in Chrome, also without a Last Stand.

Decisions: `docs/decisions/2026-12-24-raid-last-stand-home.md` and `2026-12-24-small-layout-finds.md`. Stills at every key size: branch `stills/layout-fixes-20`, `4` to `12`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtB1ifpcbGdsrLA9EN
