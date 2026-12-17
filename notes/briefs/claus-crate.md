# Brief: the Claus Crate, Santa's prize (Eric, Dec 17; full lane: odds, wallets, security)

You are a helper for the HunChess director (the `item-builder` lane). New branch `claude/claus-crate` from origin/main.
Read: `CLAUDE.md`, `.claude/LESSONS.md`, `docs/rules/eric.md`, `docs/rules/writing.md`, `.claude/agents/item-builder.md`, `docs/areas/shop.md`,
and `docs/briefs/holiday-dungeon.md` (branch `claude/clever-johnson-6cufw5`, PR #1494) for the dungeon it belongs to.

Eric's words (Dec 17): "a prize for Santa is it's a crate, limit 1 per account ... it won't show up in like your unowned crates. It just shows up if
you beat him, and then it'll show in your inventory ... Mr. Claus crate ... make sure that those matches should probably get run on our server ...
just so we can verify no cheating ... we can worry about the costs later. ... take the current sleigh ride we have, and we'll just make a secret one
... a variation that there's a 10% chance you get his Santa's sleigh ... the sleigh 10%, a mythic 20%, and then 70% it's a legendary item, and then
keep ... whatever's in our current ... winter one ... like the fire and ice crown ... we can include that one too."

Build:
1. **The crate** `claus-1`, shown as "Claus Crate" (Eric said "clause crate, like Mr. Claus crate"; Claus is the spelling). Odds: **Santa's Sleigh
   10%, a Mythic 20%, a Legendary 70%**; nothing below Legendary. Pools: the Winter Crate's Legendary and Mythic items (Gift-Wrap Tube, Candy Cane,
   Fire & Ice Crown) plus the other Christmas-themed Legendary and Mythic items already in the game (list them in the PR for Eric; the Candy Cane
   Sled counts). Equal odds within a tier. Its own look (red and green, a gold "C" or a Santa motif; reuse the crate drawing kit).
2. **Santa's Sleigh**, a new secret Mythic ride, a variation of the Candy Cane Sled (`ginger-sled`): Santa's red-and-gold sleigh, same rig and
   movement, its own drawing and description. It comes only from the Claus Crate (`only`, kept out of the Mythic and Forge Crates and every other
   pool). Its sound reuses the sled's.
3. **Never on sale, never listed unowned.** No Shop card, no bundle, no bonus pool, not in the Crates tab's unowned list (Eric's "Show unowned"
   rule: `e2e/shop.spec.ts` "Show unowned (Dec 2)", an eric.md guard: don't edit it; make the crate simply not appear). Once held it shows in
   your inventory and opens like any crate.
4. **One per account, granted only by the server.** A server function `grantClausCrate(account, matchId)` that grants at most one ever per
   account (enforced in storage, e.g. a unique row, so a retry or two calls at once can't grant two), returns whether it granted, and is
   tested for idempotence and races. No route a client can call to get it directly. It is not wired to anything yet: the dungeon's
   server-checked Santa win will call it (a note in `docs/areas/shop.md` and the decision note says so). If a D1 migration is needed, it's
   full lane: say so in the report.
5. An admin copy for testing, as other crates have, kept to admins.

Checks: the crate unit tests (odds, pools, `only`, the sleigh in no other crate), the grant's idempotence and race test, the Shop/Crates e2e
showing it nowhere unowned and in the inventory when held. Key-size sheets of the crate's page and an opening, and the sleigh's fitting sheet,
on `claude/claus-crate-stills` (never merged). Decision note (about 10 lines) in `docs/decisions/`.

Rules: first `git merge origin/main` before pushing; plain commits (no force-push, rebase or empty commits); commit messages end only with the
`Claude-Session:` line; no `.pr-body*` file on the branch (put the PR body in your report). Run the typecheck, the touched unit tests, and the
touched e2e specs locally (the container's Chromium: a throwaway config with executablePath /opt/pw-browsers/chromium, not committed).
Report to the director with send_message (session_id "@parent"): what changed, the Christmas pools for Eric, changed checks old → new, stills,
checks run, and the PR body. Then end your run. Don't open PRs, don't wait on CI, don't merge.

Standing limits: never print secrets or env vars, never touch Cloudflare, never inspect processes or auth files, never call session tools beyond your report. American English.
