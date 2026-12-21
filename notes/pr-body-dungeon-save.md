Holiday dungeon step 4: the maze run saved on the server at checkpoints

Step 4 of the holiday dungeon: a signed-in player's maze run is kept on the server too, so it follows the account to another device.
**Full lane** (stored data: a D1 table, the download and erase, the privacy policy): `full-e2e` label on; an independent review follows.
**Dec 21:** main merged in (the Snowman's quest, Santa from the maze, the polish batch; head `bca59332`).

**What changed**
- Server `dungeon.ts`: table `dungeon_runs` (`user_id, dungeon, run, saved_at`), `GET`/`POST /api/dungeon/run`. Every field checked and
  capped, unknown fields dropped, a fight never stored, the newest `savedAt` wins (held to the server's clock); only `DUNGEON_TOKENS.saved`
  mazes; no migration or wrangler change (`ensureSchema` makes the table). **New today:** the wall of ice (`wallDown`, optional) is checked.
- App `server-save.ts`: the device's copy paints first; the server gets the run at checkpoints (a fight's result, the Snowman's and
  Santa's too; a present, a piece picked up, the end, Start over, leaving). Coming in takes the server's copy only when newer and unplayed.
- **New today:** the wall's word followed isn't play (no stamp, nothing sent; before, a new device's untouched run would have gone up on
  leave). Breaking the wall isn't a checkpoint (the ledger is the wall). A taken copy that opens the last stretch builds the world again
  on a new canvas under the cover (the same canvas failed: a disposed world loses its WebGL context, caught by the new e2e check).
- Guests where sign-in is set up: nothing asked or sent (the sender's own check, the app's guest guard, the server's gate).
- "Download my data" lists the runs; Delete account removes them (`account-data.ts`).

**What players see.** Nothing new on one device. Signed in on a second device, the maze opens where they left it: "We picked up your
saved run." **The privacy policy's Holiday Dungeon section** (#1591's) now also says: "When you're signed in, we also keep your run through
the maze so it follows you to another device: where you stand, the minions you've beaten, your tokens and extra life, the presents you've
opened, the pieces you've picked up and the part of the map you've seen." Why adds "and so you can carry on with your run on any device";
Kept: "…and a prize's check and your maze run until you delete your account." Dated December 21. No layout changes, so no key-size sheet.

**Checks (old → new).** New: `server/test/dungeon.test.ts` (13), `app/test/dungeon-save.test.ts` (22), `e2e/dungeon-save.spec.ts` (3: up as
you leave and picked up; a guest sends nothing; a copy opening the last stretch). Changed: `account-data.test.ts` (the table's columns,
download, erase); `dungeon.test.ts`'s biggest honest run, 21 by 31 under a quarter of the cap → 21 by 48 under a third; `dungeon-tokens.spec`'s
walk began by wiping the device's run → by Start over. None removed; no guard in `docs/rules/eric.md` touched.
Run here: typecheck; the app's dungeon, handbook and Santa tests (348) and the server's dungeon, account-data, Santa, Snowman, schema
and guest tests (146), all passing; `e2e/dungeon-save.spec.ts` (3, phone). CI: the full suite.

**For the reviewer.** Switching devices drops a waiting fight (progress only). Two devices' clocks can disagree by their skew.



🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
