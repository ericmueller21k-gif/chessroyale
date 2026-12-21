Holiday dungeon step 4: the maze run saved on the server at checkpoints

A signed-in player's maze run is kept on the server too, so it follows the account to another device. **Full lane** (stored data: a D1
table, the download and erase, the privacy policy): `full-e2e` label on; review done, delta review next. Main merged in Dec 21.

**What changed**
- Server `dungeon.ts`: table `dungeon_runs`, `GET`/`POST /api/dungeon/run`; every field checked and capped, unknown fields dropped, no fight
  stored; only `DUNGEON_TOKENS.saved` mazes; `ensureSchema` makes the table (no migration). App `server-save.ts`: the device's copy paints
  first; the server gets the run at checkpoints (a fight's result, a present, a piece picked up, the end, Start over, leaving).
- "Download my data" lists the runs; Delete account removes them. Guests where sign-in is set up: nothing asked or sent.

**Review fixes (Dec 21).** S1: a save names the server copies its run grew from (`base`) and goes in only over one of them, replacing
"newest wins"; the maze waits up to `saveWaitMs` (4 s) for the server's answer before a move, tokens greyed, and sends nothing on a visit
it never answered. S2: the device's run is the account's that played it; another account's or a guest's is never shown or sent, the host
opens the maze once the account is known, and Delete account forgets every `hunchess.` key (the wider miss: same line). Nits 1-8 all done:
stamps rise across loads, the page hidden counts as leaving, POSTs limited to 60 a minute, the policy names the way you've walked, the
route checks a guest itself, an unchanged run isn't resent, the record is kept in memory with no storage, behavior tests replace source text.

**What players see.** Signed in on a second device, the maze opens where they left it: "We picked up your saved run." Opening the maze,
the tokens can stay greyed for a moment (at most 4 s) while the server answers: the look they already have while you move, so no new
layout and no key-size sheet. Someone else's run on a shared device isn't shown: the maze starts a new one. The privacy policy's Holiday
Dungeon section (#1591's) adds the run "so it follows you to another device: where you stand, the minions you've beaten, your tokens and
extra life, the presents you've opened, the pieces you've picked up, the part of the map you've seen and the way you've walked", its why
and how long; dated December 21.

**Checks (old → new).** New: `server/test/dungeon.test.ts` (15), `app/test/dungeon-save.test.ts` (25), `e2e/dungeon-save.spec.ts` (6).
Review round: server "newer save wins" → "only over the copy it grew from"; "a future savedAt held to the server's clock" → "kept as sent";
new: leaving beside a checkpoint, the route's guest check, the rate limit, bad `base` bodies. App `takeServer` → `weigh` cases; the sender
opens first; stamp tests → the record's (whose run, rising across loads, no storage); the four source-text checks (move/tap/frame bodies,
imports, checkpoint count, the wall's `follow`) → two-device flows against the server's check and e2e (a move sends nothing, leaving once,
unchanged not resent, the wall followed sends nothing). New: `account-load.test.ts` Delete account's sweep; e2e the wait, another account's run.
Changed: `account-data.test.ts` save call; `dungeon-tokens.spec` walk starts by Start over. None removed otherwise; no `eric.md` guard touched.
Run here: typecheck; the touched unit tests (238); `e2e/dungeon-save.spec.ts` (6, phone). S1/S2's e2e and the sweep test fail at bca59332.
CI: the full suite.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs2sou6hMDWzbCUrfR
