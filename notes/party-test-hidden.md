# Party test: the Hidden Boss (Dec 30)

Branch `claude/party-hidden`. Four real browsers, each its own signed-in account, on a local server, phones and computers mixed, dressed
in the widest items and with 16-letter names. Stills: `stills/party-hidden`.

| Played | How it went |
|---|---|
| Town, room, summoning, child, man, four boards, results (a win by the admin's 🏆) | To the end, no page errors |
| A real loss (18 turns, mated by the child) | All four "Defeat", +20 XP and +4 coins each |
| 8 sizes: child light and dark, man light, four boards light, end light and dark | Two looks fixed, four asked below |
| All four press Challenge, pick, or talk at once | One fight, one move, the same chat order for all |
| Connection lost 5 s and 65 s | "Reconnecting…", then the same board as the others within a second |
| Everyone resigns, back to town, the same four again | A new fight, nobody pulled into the old one |
| Tab closed for over a minute, then back | Their seat is kept; others play on |
| One doesn't pick for 60 s | Kick shows; kicked goes home, is told, stays out on a reload |
| One resigns | Out in 4th, no XP before move 10; three play on |
| Two never arrive | The fight starts after 60 s with the two who came |
| Page reloaded in the summoning, the child's match and the four boards | Two bugs fixed |
| Frame rate, full party against teammates hidden (phone, desktop) | 60 against 60 (a computer's browser, not a real phone) |

## Found and fixed
1. **Four boards: everyone but the first seat opened on the first seat's board,** their own clock and hearts running.
2. **A reload in the summoning lost you the fight.** You were back in the street, your seat empty.
3. **A reload in the fight forgot it was his room's:** place numbers came back in the players box, "Back to town" was "Home".
4. **"Challengers 3 of 4" fell to "0 of 4"** all through the summoning.
5. **Phones' small boards** showed one letter of a player's name, or none.
6. **The result told four real players "fewer than 2 real players".** Gone for his fight.

## To decide (shared code or your call; not changed)
- **Your pawn and teammates on a computer:** the "…" and check marks cover tall hats, and your pawn overlaps the teammate above it by 3 px.
  Shared with the tower party's floor (`dk-party`).
- **Three teammates on a phone** are about 10 px wider than their column: a weapon or the Kick button lies over the players box, and two
  Kick buttons touch. Same code.
- **Boss Battle parties** still get the untrue "fewer than 2 real players" line (`Results.tsx`). They're never ranked. Drop it there too?
- **In his room the others are plain, nameless pawns** who come in on one square, so three look like one. Show their looks and names?
- "Play again" and "Back to town" do the same thing after his fight.
- "You were removed from the party." is what a kicked player reads, though his room has no party.
- Places go by average loss, so the player with the fewest points can read "1st". The rule for every boss.

## Not played
- **A real win and its pay:** wins came from the 🏆, which pays nothing. A draw: none came up.
- A phone going to sleep, and a real phone.
- Not played again here: a fifth at the door and Cancel racing the start have their own tests.
- **CI hasn't run:** it needs the PR. The local server printed no errors in the runs I checked.
