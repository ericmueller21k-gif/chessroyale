# Auto Chess between two people: the plan (Dec 23)

Casual only: no rank, coins, crates or XP, and no result stored. Off for players (`AUTOCHESS_PVP.live` = false) until Eric has played it.

## Where the code runs
- **The rules** move once from `packages/app/src/autochess/` to `packages/chess/src/autochess/` (`@chessroyale/chess/autochess`). The bot game, the server and the sims all import them. Sounds, hops, hit particles and piece shapes stay in the app.
- **The game** is one Durable Object per game, `AutoChessGame`, with its logic in a pure file (`autochess-room.ts`), built like 1 v 1's `duel-room.ts` and `duel-do.ts`. It holds the seed, both sides' gold, shops, benches, levels, boards and HP, and runs every step on alarms.
- **Finding a game:** the matchmaker gets an Auto Chess queue. It pairs the two who have waited longest, one open game per account. Inviting a friend uses the invites we have, with one new kind, and comes last (PR 4).

## The fight comes out the same for both
1. When the move step ends, the server fixes the start: both final armies, who moves first and the stand-in seed. It sends the same start to both.
2. Each device plays the fight with the HunChess engine, as the bot game does today. The engine has a fixed node budget and no clock in it, so the same start gives the same fight. I ran 24 fights twice in Node: 24 of 24 identical. Still to prove: Safari's engine against Chrome's.
3. Each device sends its finished move list. If both lists match, the server replays it by the rules and settles HP and gold itself.
4. If the lists differ, or one is missing 10 s after the start, the server runs the engine itself, and its fight is the one that counts. A device showing another fight switches to the server's.

This follows "devices first, checked against each other, the server when they disagree". A changed app can only cause a mismatch, which the server then settles. **The other choice** is that the server always runs the fight: less code, about 1.5 s of CPU a fight (longest seen 3.7 s).

## Messages (WebSocket, JSON)
- **App to server:** `hello`, `buy`, `hold`, `place`, `sell`, `reroll`, `xp` (each with the round and an action number, so a resend does nothing twice), `move` and `undo` in the move step, `fight` (its move list), `next`, `say`, `leave`.
- **Server to app:** `welcome` and `state` (your side in full and what you may see of theirs), `no` (why an action was refused), `fight` (the start), `settled` (the result), `said`, `presence`, `over`.
- **What you may see of theirs is what the bot game shows today:** HP, level, XP, bench, circles, and pieces once revealed. Their gold, shop, hidden kinds and stars, and the seed are never sent. Their moves in the move step arrive only with the fight.

## Cost per game (list prices, about 8 rounds and 10 minutes)
| | Per game |
| --- | --- |
| Object awake the whole time (77 GB-s, the worst case) | $0.0010 |
| About 500 rows written (state and alarms) | $0.0005 |
| About 150 billed requests | under $0.0001 |
| The server running every fight, if it ever had to (12 s CPU) | $0.0002 |

So about $1.50 to $2 per 1,000 games, before the free monthly amounts. These counts are estimates; I'll replace them with counts from a real game in PR 2.

## Leaving, dropping and the switches
- A dropped player comes back to the same game by their account. Their pieces keep playing meanwhile. Gone 60 s in a row, they lose. If both are gone, the game closes with no winner.
- Leave asks first, and leaving loses the game. Someone who never connects within 20 s calls the game off.
- After a round, the next one starts when both press Next round, or after 12 s.
- `PAUSE_AUTOCHESS` stops new games; running ones finish. While `live` is false the server refuses anyone who isn't an admin.
- **Chat** is the meeting's four lines, sent through the 1 v 1 chat rules (chat off, bans, mutes, blocks, the age gate, rate limits). Player reports work as in 1 v 1.

## Left out
Rank, coins, XP, quests, match history, watching, rematch, typed chat, the town's tables, residents as opponents, and any cheat detection beyond the fight check.

## The PRs
1. **The shared rules** (a move, no change for players).
2. **The server:** room, object, queue, switches, unit tests. Nothing in the app opens it yet.
3. **The app:** the same screen fed by the server, a way in for admins, two-player e2e, key-sizes sheet.
4. **Invite a friend**, if PRs 2 and 3 leave it as cheap as it looks.

## For the director
- **PR 2 adds a Durable Object class**, so `wrangler.jsonc` gets a migration (`v9`), which Cloudflare applies when it merges to main. I won't touch Cloudflare myself.
- **Eric needs a second admin account to try it** while `live` is false, unless an admin's invite may let a non-admin friend in. I'm building admins only.
- **The way in needs a small new choice** on `/autochess` ("Play the bot" or "Find a player"), since the bot game starts at once today. I'll send a still before building it.
