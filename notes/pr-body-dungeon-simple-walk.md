# Holiday Dungeon: run through the maze, and blocked tiles that look solid

**What players see** (admins only for now)
- Tap a tile to run to it, use the arrow keys or WASD, or hold Chess Town's on-screen arrows. The camera stays as it was.
- The row of pieces, lit moves, pieces to pick up, every present, the lives and the words about them are gone.
- A minion who sees you still stops you, walks up and fights. A lost fight puts you back on the last tile before he saw you, with nothing spent, and he's still there. There's no starting over.
- Snowbanks, fences, the wall of ice and the edge of the woods are solid 3D shapes on their tiles.
- A run kept from before opens where it stood, with its beaten minions beaten.

**How**
- One switch: `HOLIDAY_DUNGEON.walk`, "run" by default. "tokens" is the older way, whole. `?walk=tokens` opens it for the tab (a test switch).
- Running uses the town's own walker, path finding, keys and arrows (`WalkPad.tsx`, moved out of `Town.tsx`).
- No server change. After a loss the run gets a new number, so the server's count of losses to Santa starts again.
- A fight forfeited from home's card costs no life either.
- The presents gave pawn, knight, bishop, rook and queen tokens, coal, a lost token or a slide back two tiles. The golden one only said where the Snowman's crates are, and the message after beating him says it now. The crates themselves are unchanged.

**Lane:** targeted. The impact map hints "full" because `DUNGEON_TOKENS` gained `runMs` (130 ms a tile), which is no money or odds.

**Checks**
- New: `dungeon-run.test.ts` (every minion stands in the only way, a run ends where he first sees you, the loss rule, an old run) and `e2e/dungeon-run.spec.ts` (tap, key, held arrow, reload, a fight lost, a fight won), which passed on phone and computer.
- Local: typecheck; 1,587 unit tests (the files this touches); every dungeon spec on the phone; the token walk on both; the town's arrows and minimap on both. Not run here: `two-boards`, the other dungeon specs on the computer and the rest of the suite. CI starts with the PR.
- `@perf`, before → after: our part of a frame 2.6 → 2.8 ms (budget 7). The software GPU's frame rate at 2x pixels fell about 13%, 16.4 → 14.3 fps, from the solid tiles. Against the maze with no trees it's 0.62 (at least 0.4). Not measured on a real phone.

**Changed checks (old → new)**
- `dungeon-tokens`, `dungeon-save`, `dungeon-last-stretch`, `dungeon-santa-arrival`, `dungeon-gate`, `two-boards` specs: the default way → the token way, asked for before each test (`tokenWalk`). No assertion changed. `dungeon-tokens.spec.ts` guards two of Eric's rules (the frame on a computer, no disc under your pawn alone).
- `perf.spec.ts`, two maze tests: `?allpieces` → `?allpieces&walk=tokens`.
- `dungeon-last-stretch.test.ts`: the source line `placeOf(maze, false)` → `placeOf(maze, false, running)`.
- `solo-resume.test.ts`: the forfeit that costs a life now sets the token way; a new one covers running.

**Stills:** `stills/dungeon-simple-walk` at 750f6f127 (every key size, light and dark; before and after).

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRuGh4E9TWfwoF2nZ9P
