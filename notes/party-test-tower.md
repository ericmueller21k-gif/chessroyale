# Party test: Battle Tower (Dec 30)

Branch `claude/party-tower`, `1fb65805b` (main dd5096023 merged in). Stills: `stills/party-tower`. All on a local server, each player in a
browser of their own with an account of their own, phone and computer mixed.

| Party | Played | How it went |
|---|---|---|
| 4 | Lobby, clerk, invites, READY, START, floor 1, on together, floors with several bosses, the Stranger's floor 10 | Works; the fixes below |
| 4, 8 sizes, light and dark | Floor room, game, end pages (won, lost, climb over) | One look fixed (the floor room) |
| 2, 3, 4 | Champions' longest words at all 8 sizes: all 12 champions | Words no longer over a teammate or their check |
| 4 | Floor 25 (crate), one uses Freeze, one resigns on turn 1, three win | The Freeze is the user's alone and all four see its square. Each winner: 30 tickets and 1 crate, once. The leaver: nothing, no life spent |
| 4 | Floor 4 lost by mate on the last life (11 moves) | "Climb over" for all four: 10 XP and 2 coins each. A new climb from floor 1 together starts at once |
| 2 | One resigns past the free moves on their last life, holding an item | Their climb ends and the item goes. The other plays on |
| 4 | Two take the last seat at once, a kick, an invite after it, reloads, the leader gone for good | One gets in. The leader keeps the lead; the rest see the fixes |
| 4 and alone | Frame rate, normal CPU | 60 a second in the battle, both, phone and computer |

In the tower's lobby this container draws 9 a second with four players apart and 9 with four together (no graphics card), so it says nothing
about a real phone. No page errors in the runs read; the server log wasn't read line by line.

## Found and fixed
1. **The lead went to whoever was back first after a game**, in every kind of party, and a tower party then went on with that person's climb.
   Now the leader keeps it through the game and 60 s after (20 s after a drop).
2. **Told nothing** when kicked, too late for the last seat, turned away after a kick, or the party closed. Also when away from a floor too
   long, a gap my own change had opened (the review found it).
3. **Standing in the floor room for good** when its room closed before you got in. Now you go down to the lobby and are told.
4. Teammates were cut off in the floor room, at all 8 sizes.
5. After a reload the clerk showed four open seats while your party waited, and "A new climb from floor 1" while the leader was away.
6. Two tabs of one member both went into one seat.
7. Champions' words covered teammates and their checks.
8. A floor left free: the clerk said the climb was over. Now you're in the lobby, the climb still on.
9. A Squads lobby everyone had left held the lead for up to 3 hours.

## For you to decide
- **A crate floor's end page doesn't mention the crate.** It shows the 30 tickets only; the crate is waiting in Shop & crates. It needs new
  words or a picture, so I left it.
- **"You were away from that match too long: a bot took your seat, and it counted as a loss."** Reused as you said, but in the tower no bot
  takes the seat, and away before your second move costs no life.
- **Resign on your first move** asks "It counts as a loss", though that leave is free.
- A friend's solo climb won while you were off: the floor room still shows a life spent, as your own account can't tell. More than a line or two.

## Left as it is
- Invite stays pressable for a friend who was kicked: goes with the "party that stays together" work.
- In a word box's first 0.17 s it can touch the top of a check. A first line said right after a reload, in the middle of a champion's act, can
  sit too high (in solo too).
- A member who comes after the 30 s wait gets "Can't join. This match has already started."
- Antlers touch the disc of the seat above on the laptop. A phone's player list shows 3 of 4 rows. A boss's strike shakes the board 2 to 4 px.
  Teammates are plain pawns in the floor room.

## Not played
- A real phone. A draw (unit tests only). The shop between floors as a party. A whole climb to floor 99.
- One going on alone on the party's climb after the others stop. Tickets going to 0 at a climb's end (seen for the item; the same write).
- A floor won while you're away, in a browser (a unit test covers the clerk's side).
- The words sweep after the merge with main: all 12 champions with four, and only three of them with two and three. The rest passed before
  the merge.
- CI hasn't run: it needs the PR.
