# The Hidden Boss's slow moves in phase 2: what I found and fixed (Dec 7)

Brief: `notes/briefs/recluse-slow-moves.md` (branch `claude/director-notes`). Engine lane, xhigh.

## What Eric saw

Dec 6, about 21:13Z, his iPhone on hunchess.com, the Hidden Boss's room fight with three bots, phase 2. On his own board the boss's
first move took about 20 seconds; about 8 moves later it was very slow again.

## What the logs show (Workers Logs, read with the read-only token; no value printed)

Eric's fight is lobby `SVC99` (Durable Object `25c1f533…`). It's the only phase 2 fight in the logs between 18:00Z Dec 6 and 06:00Z
Dec 7. All of its lines from 21:00 to 21:45Z:

- **The engine server was warm.** It had stopped at 21:07:52 ("Activity expired"). The warm-up at his fall (`begin`, `warmEngine`)
  booted it: "engine server ready on 8080" at 21:11:03. His first search started at 21:13:27, 2 minutes 24 seconds later. Nothing
  else used the container during the fight (no judges' lines, no other lobby).
- **No try was lost, and none timed out.** All 88 of his searches were first tries (`w….1`); none said "no answer". Their times
  (`engine server for the Hidden Boss: … in N ms`): median 2,140 ms, 90th percentile 2,866 ms, worst 3,932 ms, fastest 387 ms.
- **The clocks paused three times, briefly:** 101 ms (21:13:40), about 600 ms (21:14:35) and 932 ms (21:15:01). Each pause came when
  three or four of his searches started together with the bots' server searches on the container's single queue. Six of the 88
  searches ran past the 3 s `pauseMs`.

**The lead is wrong.** The 20 s was not a try lost or timed out (`searchMs` 15 s + 5 s), and not a cold engine server.

**What the logs do point to: Eric's phone went quiet for about 30 s as the clocks started.** Each search line carries the event that
started it. From the clocks' start (about 21:13:19: the container booted 2 to 3 s after the warm-up at his fall, and the clocks
start 138 s after the fall) until 21:13:49.5, every search of his was started by the lobby's own timer. None was started by a message
from Eric's phone. Eric's first move would have started one at once (his reply is asked in the same event). In the same window the
phone answered none of the bots' moves it was asked for. On each bot board, his next search started 8.1 to 8.7 s after his last
move there, which is `askMs` (6 s) plus the server's search for the bot (2 to 3 s). With the phone answering, the gap is 0.9 to 2.6
s. The first search a message from the phone started came at 21:13:49.5, with 23 legal moves (black's reply to a first move):
most likely Eric's first move arriving about 30 s after the clocks started. The engine server answered it in 2,084 ms.

So the boss's reply took 2 s once the server had Eric's move. Eric's move reached the server about 20 to 30 s late, or the phone
showed nothing in that time. The server can't tell which: it logged no socket closes or reconnects, and no board per search, before
this change. I can't see the phone from here. Two causes fit: the phone's socket stalled (the app has no heartbeat, so it only
notices a dead socket when the OS closes it, and then sends the pending move again on reconnect), or the phone was busy as the four
boards came up. The second slow spell fits the same pattern (no search started by the phone's messages from 21:14:16.6 to
21:14:54.1), though without board ids that's weaker evidence.

## What I changed

1. **His strength online, capped by a setting** (Eric's Dec 6 ask). `RECLUSE_ONLINE.strength: "capped" | "full"`; each preset is the
   engine server's nodes per group of his moves and a window in centipawns (he plays one of the moves within it of the best, at
   random; a mate in one always). Default `capped` (20k nodes, 60 cp); `full` is today's (120k nodes, the best). Measured: see "His
   strength" below. It also searches a sixth of the nodes, so his moves should come about four times sooner, and four boards at once
   should no longer stack past the 3 s pause.
2. **A lost try retried at once.** The lobby's object keeps the ids of the searches it's waiting on, in memory. A try that isn't
   there was lost with a restarted object (a deploy mid-fight) and is tried again at the next wake. On a fresh object with a try
   out, the lobby wakes at once. Before: 20 s (`SERVER_LOST_MS`). Phase 2's tries and his phase 1 move no device answered.
3. **A second warm-up** as his phase change starts (`at`), 29 s before the clocks, so the engine server is up whatever the
   cutscene's length (the first stays at his fall).
4. **Log lines that place a stall:** each search of his names its board; each person's phase 2 move logs when it came in their turn;
   a board player's connection closing and coming back is logged with the gap. The next playtest's logs will say whether a slow
   reply was his search, the phone's connection, or the phone's move arriving late.

## His strength (reports/recluse-strength.md)

Two runs of 300 positions like his boards (Chess960 starts played on, his side to move), native Stockfish 17.1 as on the engine
server, his pick through the lobby's own code. Each move scored as the rating curve's are (loss in points against a 2M-node search);
Stockfish's own UCI_Elo levels on the same positions give each run a rating line.

| | Loss per move | Rating (the runs' lines) | App's curve | Moves losing over 10 | Search a move here |
| --- | --- | --- | --- | --- | --- |
| Before: `full` (120k nodes, the best) | 1.15 to 1.26 | about 3,300 | 3,790 to 3,890 | 3.3% | 720 to 768 ms |
| After: `capped` (20k nodes, within 60 cp) | 3.29 to 3.50 | 2,580 to 2,690 | 2,670 to 2,735 | 10.3% | 185 to 192 ms |
| Stockfish's UCI_Elo 2650 | 3.36 | 2,605 | 2,713 | 9.7% | |

On production at `full` (Dec 6): his searches took a median of 2.1 s (0.4 to 3.9 s). `capped` searches a sixth of the nodes; the next
fight's log lines will give its production time.

## What's left, and its lane

- **The phone's 30 s silence at the clocks' start** (the real cause of Eric's 20 s): the app, not the engine. Next playtest: read the
  new lines for that lobby (`… is back in phase 2 after N ms away`, `phase 2 board B: p1's move N came T ms into their turn`). If
  the socket stalled: the app needs a heartbeat (hub/app lane, Opus high). If the phone was busy: profile the phase 2 screen's first
  seconds on an iPhone (app lane).
- **The bots' server searches share his queue** when the host's phone misses `askMs` (it did through the first 30 s). Capped, his
  searches are short enough that this no longer pauses the clocks; the bots' own nodes are unchanged (a bot-strength change, not
  measured here).
- A third engine instance stays Eric's spend, only once the logs show other lobbies' searches delaying him: none did on Dec 6.
