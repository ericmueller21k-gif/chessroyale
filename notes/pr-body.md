## The Hidden Boss's slow moves in phase 2, and his strength capped (Eric, Dec 6)

**What Eric saw** (Dec 6, iPhone, his room fight, phase 2): the boss's first move on his board took about 20 s, and again about 8 moves later.

**What the live logs show** (lobby SVC99, 21:13 to 21:17Z; full timeline in `notes/recluse-slow-moves.md`):
- The engine server was warm: the warm-up at his fall booted it at 21:11:03, 2 min 24 s before his first search.
- All 88 of his searches were first tries, none empty. Median 2.1 s, worst 3.9 s. Three clock pauses, each under 1 s.
- So the lead (a lost try plus the 20 s retry, or a cold engine) is wrong. No message from Eric's phone reached the lobby for about 30 s
  after the clocks started: no bot answers, and his first move arrived about 30 s in, then was answered in 2.1 s. That points at the
  phone or its connection, not the engine. The new log lines below will tell which at the next playtest.

**What changed**
- **His strength online** is a setting, `RECLUSE_ONLINE.strength`. `capped` is the default: 20k nodes a group, and one of the moves
  within 60 cp of the best (`hisChoices`). `full` is the old behavior (120k nodes, the best); `strength: "full"` switches back.
  - Measured with native Stockfish 17.1, two runs of 300 positions (`reports/recluse-strength.md`).
  - `full` is about 3,300. `capped` is about 2,650 (2,580 to 2,700 on the runs' lines, 2,670 to 2,735 on the app's curve), and blunders
    about as often as Stockfish's own UCI_Elo 2650.
  - His search is a sixth of the nodes: 185 ms a move here against 720 ms.
- **A try lost with the lobby's object** (a deploy mid-fight) is retried at once instead of 20 s later. The object keeps the ids it's
  waiting on in memory (`phase2Searching`, `lost`), and a fresh object with a try of his out wakes at once (`hisTryOut`). This covers
  phase 2 and his phase 1 server move.
- **A second warm-up** as his phase change starts (`warmed`). The first, at his fall, stays.
- **New log lines:** each search of his names its board, each person's phase 2 move logs when it came in their turn, and a board player's
  connection closing and coming back is logged with the gap.
- `moveGroups` moved to `judges.ts` (`fairplay-deep.ts` re-exports it), and his pick moved to `bosses/recluse-pick.ts`, so the sim
  measures the real code. The internal handbook now names his online strength.

**Player-visible:** he plays at about 2,650 instead of about 3,300, and his moves come faster. No screen changes.

**Checks changed (old → new):** none edited or removed. Added 8 tests in `server/test/recluse-online.test.ts`: the presets, his nodes
per request, his window, his move online, a lost try in phase 1 and in phase 2, the object waking on restart, and the second warm-up.
Each fails without its fix (checked by mutation). The existing warm test is unchanged.

**Tests run:** typecheck; all server tests (2,557); core, sim and handbook tests (676); the impact map's ★ tests.

**Lane:** full. It touches the server, the engine and `fairplay-deep.ts`, which is a full-suite foundation. Other branches touch the same
files: `claude/crystal-reconnect` (`lobby.ts`) and `claude/world-engine` (`e2e/areas.json`, a one-line add here).

**Left:** the phone's 30 s silence belongs to the app lane (a heartbeat, or profiling the first seconds of phase 2 on an iPhone). Read
the new log lines after Eric's next phase 2 fight.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrSVLvCGNtKirDVnUP
