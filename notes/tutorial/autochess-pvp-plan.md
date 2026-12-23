# Auto Chess between two people: the plan (Dec 23)

Casual only: no rank, coins, crates or XP, and no result stored. Off for players (`AUTOCHESS_PVP.live` = false) until Eric has played it.

## Where the code runs
- **The rules** move once from `packages/app/src/autochess/` to `packages/chess/src/autochess/` (`@chessroyale/chess/autochess`). The bot game, the server and the sims all import them. Sounds, hops, hit particles and piece shapes stay in the app.
- **The game** is one Durable Object per game, `AutoChessGame`, with its logic in a pure file (`autochess-room.ts`), built like 1 v 1's `duel-room.ts` and `duel-do.ts`. It holds the seed, both sides' gold, shops, benches, levels, boards and HP, and runs every step on alarms.
- **Finding a game:** the matchmaker gets an Auto Chess queue. It pairs the two who have waited longest, one open game per account. Inviting a friend uses the invites we have, with one new kind, and comes last (PR 4).

## The fight comes out the same for both
The server always runs the fight (the director's call, Dec 23) and sends both players the finished move list. The devices only play it back.
A result has to be beyond either player's reach, it is less code than checking two devices against each other, and it costs about 1.5 s of
CPU a fight (longest seen 3.7 s of 24 fights). To check in PR 2: it fits the object's CPU limit, messages still get through while it runs,
and neither player sees a wait.

## Messages (WebSocket, JSON)
- **App to server:** `hello`, `buy`, `hold`, `place`, `sell`, `reroll`, `xp` (each with the round and an action number, so a resend does nothing twice), `move` and `undo` in the move step, `next`, `say`, `leave`.
- **Server to app:** `welcome` and `state` (your side in full and what you may see of theirs), `no` (why an action was refused), `fight` (the start, its moves and the result), `said`, `presence`, `over`.
- **What you may see of theirs is what the bot game shows today:** HP, level, XP, bench, circles, and pieces once revealed. Their gold, shop, hidden kinds and stars, and the seed are never sent. Their moves in the move step arrive only with the fight.

## Cost per game (list prices, about 8 rounds and 10 minutes)
| | Per game |
| --- | --- |
| Object awake the whole time (77 GB-s, the worst case) | $0.0010 |
| About 500 rows written (state and alarms) | $0.0005 |
| About 150 billed requests | under $0.0001 |
| The server running every fight (about 12 s of CPU) | $0.0002 |

So about $1.50 to $2 per 1,000 games, before the free monthly amounts. These counts are estimates; I'll replace them with counts from a real game in PR 2.

## Leaving, dropping and the switches
- A dropped player comes back to the same game by their account. Their pieces keep playing meanwhile. Gone 60 s in a row, they lose. If both are gone, the game closes with no winner.
- Leave asks first, and leaving loses the game. Someone who never connects within 20 s calls the game off.
- After a round, the next one starts when both press Next round, or after 12 s.
- `PAUSE_AUTOCHESS` stops new games; running ones finish. While `live` is false the server refuses anyone who isn't an admin or a beta tester (#1686).
- **Chat** is the meeting's four lines, sent through the 1 v 1 chat rules (chat off, bans, mutes, blocks, the age gate, rate limits). Player reports work as in 1 v 1.

## Left out
Rank, coins, XP, quests, match history, watching, rematch, typed chat, the town's tables, residents as opponents, and cheat detection.

## The PRs
1. **The shared rules** (a move, no change for players).
2. **The server:** room, object, queue, switches, unit tests. Nothing in the app opens it yet.
3. **The app:** the same screen fed by the server, a way in for admins, two-player e2e, key-sizes sheet.
4. **Invite a friend**, if PRs 2 and 3 leave it as cheap as it looks.

## Answered by the director (Dec 23)
- The server always runs the fight.
- The new Durable Object class (`v9`) goes in with PR 2, after its review. Look at main's last tag again before that push.
- While it's off: admins and beta testers, by #1686's own check. No exception for an invite.
- `/autochess` gets a small choice ("Play the bot" or "Find a player"). A still (phone and 1536 x 730) goes to Eric first.
