# Opening rehearsal: the game with opening-day settings (from the director, Dec 25)

Eric wants to open HunChess to the public for a first test, with coin sales and trading ON. Nobody has run the whole game with every opening-day switch set at once.
Your job: set them all on one branch, find what breaks or reads wrong, and leave a branch that can be merged on the day. **Nothing here merges or goes live until Eric says go.**

Read first: CLAUDE.md, `docs/launch-checklist.md` (its table "The launch switches"), `docs/areas/payments.md`, `docs/areas/ops.md`,
`packages/server/test/launch-flags.test.ts`, `ROADMAP.md` "The known blockers", `notes/briefs/rules-common.md` on `claude/director-notes`.

## Part 1: the switches, on `claude/opening-day`
`LAUNCH.launched` true; `GLOBAL_CHAT_BOTS` false; `SHOP_FREE` false; `PAYMENTS.live` true; `TRADES.enabled` true; in `wrangler.jsonc` `TEST_ACCOUNTS_CLIENT_ID` "",
`RESIDENTS_CLIENT_ID` "", `RESIDENTS_HOST_ON` "0"; `UPDATED` in `Legal.tsx` marked in the PR text as "becomes the day's date".
Leave alone, and list as not done: `ACCESS_AUD` (Eric sends it), `BOSS_ADMIN_FIRST`, `TRACKERS`, `TUTORIAL.live`, the residents' container and deleted-class migration
(a separate PR; write down exactly what it would take out, change nothing). Make each switch its own commit, so any of them can be left out on the day.

## Part 2: what breaks
1. The unit tests and the typecheck with the switches set. For each failure say which: the test assumed beta settings (fix the test so it holds both ways, never loosen it), or the game is wrong (fix the game).
2. The e2e: run locally only the specs that touch money, the shop, trades, sign-up and the launch flags; the director opens a draft PR for a full run.
   Many specs lean on free shop items or on test accounts. Prefer giving the test its own coins or account over a switch in the game.
3. By eye, signed in as a plain player (not an admin), phone 440x786 and computer 1886x959: home, shop, crates, a coin pack up to Stripe's page, the trade page from a friend, wallet at 0 coins,
   someone in Saskatchewan (no packs), a guest, a brand-new account's first ten minutes. Look for anything an admin sees that a player doesn't, words like "test", "beta" or "admins only", free prices,
   dead buttons, a page that assumes sales are off.
4. Words: anything in the game, the Handbook or the legal pages that says or implies coins can't be bought yet or trading isn't open.

## Rules
- Guard tests of Eric's rules (docs/rules/eric.md): never edit one; tell the director. Add lines only where they add coverage.
- Changes that are right with the switches off as well (a test that should hold both ways, a wrong word, a dead button) go on a second branch point: put them FIRST in the history, before the switch commits,
  and tell the director the sha where they end. The director opens those as a normal PR now.
- Never touch the live site's data, Cloudflare, Stripe or any key. Local server and the stand-in Stripe only.
- A weakness that could be used on the live game today: by message to the director only, in neutral words, never in a file, commit or PR.
- About two hours. Push at each real step. Report by message: the two shas, what broke and why, what a player sees differently on the day, what is left, 10 stills at most.
