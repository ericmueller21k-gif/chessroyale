# Control Room, part 2: find a player, give, take, put back and undo (server)

**Lane: full** (stored data, wallets, the ledger), with an independent review. Built on `claude/control-lock`: merge that one first.

**What it does.** Ten addresses behind part 4's guard (`control-players.ts`; shapes in `packages/core/src/control-types.ts`): the player search, a player's page, their story from the ledger in plain sentences, the item search, preview, do, the log, and what waits for Eric's yes.
- Each give, take, put back and undo is one ledger op keyed by its confirm screen's request id: a second tap, or two at once, does nothing more.
- Given items, and what a given crate gives, never trade unless Eric ticks it. Given coins are earned coins, so no refund or sale counts them. Coins a player bought can't be taken here.
- An undo takes back only what is still there: an item since traded or etched stays, and spent coins stay spent.
- A day's limits are in `CONTROL_GIFTS`. Past one Eric is asked once more. Claude gives small things alone; the rest, and every take, waits for him. Claude is never told an email, a payment or an admin's address.
- `control_log` can't be edited or deleted (database triggers) and names an account only by its ledger id.

**New tables** (made by `ensureSchema`, no change to old rows): `items_gone`, `control_log`, `control_why`, `control_waiting`. Nothing for Eric to set.

**What players see**
- A given item's tile and a trade say: "We gave you this, so it can't be traded." (six languages)
- Privacy policy, "Your inventory and rewards": support's gifts and takes are recorded with the reason, and a deleted item's details are kept a year so it can be given back. Dated January 1, 2027.
- Data download: `itemsGone`, and how many support records there are.

**Changed checks (old → new)**
- `schema-fast.test.ts`, refused triggers logged: exactly 2 lines → one for each append-only trigger (the log's are added).
- `account-data.test.ts`, pinned columns: + `control_log`, `control_waiting`, `control_why`, `items_gone`.
- `permissions-table.ts`: + the ten addresses, `who: "control"`.
No check that guards a rule in `docs/rules/eric.md` changed.

**New tests:** `control-acts` (twice at once, a gift since traded or spent, a deleted account, limits), `control-players` (through the real locks), `control-catalog` (37 phrases). `control.test.ts` asks each new address without each lock. The addresses aren't in `accounts-audit.test.ts`: its lists are the game's own address, where these answer "Not found" (`permissions.test.ts`).

**Good to know**
- An item deleted before this ships has no details kept: it can be given again by hand, and "Put back" is greyed with why.
- There is no friend code or profile address in the game, so the search takes a name, an email or an account id.
- "Recent matches" are 50 v 50, Classic, boss battles, Squads and ranked 1 v 1. Tower runs, Auto chess, Hero chess and the seasonal matches aren't listed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvnfejwFLtatpKUX5z
