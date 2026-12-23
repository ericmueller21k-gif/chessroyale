# Independent review: two-player Auto Chess, the server's half (Dec 23)

Read only: you change no branch. `rules-common.md`, CLAUDE.md, `.claude/LESSONS.md`, `docs/areas/matchmaking.md`, `fairplay.md`, `ops.md`, and the job's own brief `autochess-pvp.md`. The branch is `claude/autochess-pvp` at **e5aa97b94**; its base is PR #1687 (`6d50ecc18`, a pure move), so read `git diff 6d50ecc18...e5aa97b94`. The author's account is `notes/pr-body-autochess-server.md`: read the code first, then compare.

Look hardest at:
1. **Ranked 1 v 1 and every other queue:** `openGame` and `placePair` are shared now. Is ranked's pairing, cost and failure handling the same as on main, line by line (a pair never lost, never placed twice, a search never left hanging)?
2. **The server decides everything:** can a client send a move, a buy, a roll or a fight result it shouldn't, out of phase, twice, for the other player, or with huge or broken input? Can either player learn the other's shop, bench, next rolls or the coming opponent's board early?
3. **The Durable Object:** migration v9 against main's last tag, alarms, storage written before anything is answered, a restart or a deploy mid-game, both gone, one gone and back, two tabs, a game that never ends, clean-up of storage. What it costs per game at 1,000 games a day.
4. **Who gets in:** admins only until Eric says otherwise, on the server and not only on the screen; bans refuse; blocked pairs never meet.
5. **Results:** casual only: nothing pays coins, XP, RP or quests unless the brief says so; nothing written twice.
6. Tests that would still pass with the thing they guard broken.

Prove a finding where you can with a small failing test in your scratchpad. No fuzz marathons, no full e2e. One pass, about 45 minutes.

Hand back: findings ranked (must fix before merging / follow-up / note), each with file:line, what a player would see and how you know; then what you checked and found right; then MERGE, MERGE AFTER FIXES or NOT. Write it to `notes/reviews/autochess-server.md` on `claude/director-notes` if you can push there, else send it whole. A weakness that works on the live site today goes only in the message to the director, never in a public file.
