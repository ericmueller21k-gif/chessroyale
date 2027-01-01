Four small things in the Battle Tower, two from playing whole games in the browser at 390 and 1366 px (alone and with two people) and two asked for after them.

**What a player notices**
- **Coming back to a floor above 50** (the page loaded again on your turn): it replayed the whole game from move 1 first. Now only the last move plays, and it's your turn. The 50 v 50 already did this.
- **A party's floor you resigned:** the end page said "1st of 2" and "Out in 1st place of 2.", with Play again and Home, which both went to the tower. Now: "You resigned", "You left floor 2", and one button, Back to the tower.
- **Kick on a phone** is easier to hit. It looks the same and nothing moves.
- **Kicked from a floor that cost you a life,** the note back in the tower says so: "You were kicked and lost a life." In six languages.

| | Before | After |
|---|---|---|
| Floor 51 loaded again | every move of the game played again | the last move only (1 run) |
| End page of a party floor you resigned | a place, and 2 buttons to the same room | no place, 1 button |
| Kick's tap area, phones and the upright tablet | 40 x 24 px | 44 x 44 px or more, over no other button |
| Note after a kick that took a life | "You were removed from the party." | says the life too, on as many lines or fewer |

**Calls made:** "You resigned" for a party and not the solo floor's "Defeat", because the party plays on and may win. The line saying every climb is saved with the party's result is gone for someone who left: it wasn't true for them. The kicked note waits until your climb has been read, so it never changes under your eye; with no answer in 8 s it's the plain line and stays so.

**Changed checks, old → new** (none removed, none loosened)
- `back-in-crowd.test.ts`: two added: a boss battle you're back in starts one move back; two moves that arrive together both play. (Its group's title: "a 50 v 50's board" → "a board".)
- `tower-party.spec.ts`: added the end page of a floor you resigned; "a party's floor left after N moves": away only → away and kicked, plus every word the note says, its lines in six languages at the 8 sizes, and a kick whose read is never answered (both projects).
- `party-pawns.ts` (a party of four, a Boss Battle's party): added each Kick's tap area.
- Each new e2e check fails on the old code. New scene: `?scene=tower-party&left`.

**Looked at, no fault found:** loading the page again in a boss's turn, a reveal and at the end; 6 s offline; the Stranger's floor; a minion's fight; three bosses at the 8 key sizes in six languages; frame times and memory over a 42-move game.

**Not checked:** a real phone; Santa's fight, the seal's shop and the room between floors by hand (their specs only); a party's win page after loading the page again.

Lane: targeted. On `45ccf9d72`: typecheck clean; app, server and core units 10,491 passed; the kicked tests pass. On `1772cdb3c`, before the 8 s fallback and the last merge of main: nine specs (tower, party, two boards, Stranger, dungeon tokens, boss result, match menu, boss party) pass on phone and desktop, `@perf` left out.
Stills: branch `stills/sweep-tower` (`kicked-free-and-life-*`: left a kick that costs nothing, right one that took a life).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsxe5iSb3WMAf4tLhU
