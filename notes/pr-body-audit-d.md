## Audit D: what players wear comes from their locker, never the device

From the pass-3 audit, items 4 and 32.4 (`notes/audit-pass3-triage.md`, section D; brief `notes/briefs/audit-job-d.md`). **Lane: full**
(wallet-backed items, fair play): **label `full-e2e`**. Branch `claude/audit-d-cosmetics` from main `3a247fb7`.

### The bug, each place checked on main
All four were still real. Each took `look` from the app and only checked the item existed (`cleanLook`), so a modified app could show
everyone an item it never owned:
1. **The lobby's hello** (`lobby-do.ts`; raids, 50 v 50, boss battles, tower floors): `core.connect(…, msg.look, …)`.
2. **The Squads lobby's hello** (`squads-do.ts`, `SquadsLobby`): `look: msg.look`.
3. **A party's hello** (`squads-do.ts`, `SquadsParty`; Boss Battle, Battle Tower and 50 v 50 parties): `look: msg.look`.
4. **A Boss Battle or Battle Tower party's `look` message** (`squads-party.ts` `bossMessage`): `member.look = cleanLook(msg.look)`.

Every other place a look reaches other players already reads it on the server: ranked 1 v 1 (`duelEntrant`) and the town tables built
from it, the town (`town-here-api.ts`), the Weekly Cup (`events.ts`), the season ladder. Icons, chat packs and the lobby's name are
read from the account. The pawn color is a free choice, not an owned item.

### What changed
- **One helper:** `wornLook(sql, userId, admin)` in `locker.ts`, over `looksOf` (the town's one-query read; an admin's look includes
  admin copies, as everywhere). No account or a read that fails gives `undefined`, so a new seat wears nothing and a held seat keeps
  its look. It never falls back to the device's claim.
- **1:** `joiningProfileOf` reads the look alongside its other reads, and the hello passes `joining.look`.
- **2:** the hello reads the look alongside the mode-rank read and passes it.
- **3:** the hello reads it before the party is touched and passes it.
- **4:** the Durable Object reads the locker again on a `look` message (boss and tower parties only, the kinds that take one) and hands
  the core that look. With nothing read, the message is dropped. The app never sends `look` today.
- **The protocol is unchanged.** Apps still send `look`, and the server ignores it. No app change.
- Docs: `docs/decisions/2026-12-06-audit-d.md`; `docs/areas/shop.md` (the looks paragraph) and `docs/areas/fairplay.md` (a new bullet).

### What players see
An honest player sees no change: their app already sent their locker's look. A modified app's claimed items are no longer shown to
anyone. A player who changes clothes in another tab shows the new look after their next reconnect (a reload), as before.

### The read cost
One D1 read per hello for a signed-in player (`equipped_items` joined to `items` by key). In the lobby it runs in the same wave as the
profile reads the hello already makes, and in a Squads lobby beside the mode-rank read, so a hello takes no longer. A party's hello adds
one round trip (about 40 ms). An admin's read is `lockerState`, as `looksOf` reads an admin's anywhere. Nothing is cached: one read per
join is what the brief asked for, and a reload picks up a change of clothes.

### Changed checks (old → new)
- None changed or removed. None guards a rule in `docs/rules/eric.md`.
- Added: `packages/server/test/looks-from-locker.test.ts` (4 tests, one per place: the lobby, with a reconnect reading again and a
  failed read keeping the seat's look; the Squads lobby; a Boss Battle party with its `look` update; a Battle Tower party). Each failed on
  main's code (the claimed crown and snowman suit showed) and passes now.

### Tests
- `npm run typecheck` is clean. All of `packages/server`'s unit tests pass (147 files, 2,511 tests), the 4 new ones included.
- e2e: `ci-select` runs every spec (lobby-do.ts is a shared foundation), so this one needs CI's whole run. Locally, the specs whose doors
  changed passed: on phone, `boss-party`, `lobby-chat` and `tower-party` (10 passed; boss-party's computer-only test is skipped on
  phone); on desktop, `squads` (4 passed).
- `node scripts/impact.mjs --diff`: no readers outside the diff change behavior (`looksOf` is untouched), and no Eric rule is involved.
  It flags the full lane (`locker.ts`).
- Local e2e here needed `PLAYWRIGHT_BROWSERS_PATH` pointed at a scratch folder that links the pinned headless shell (build 1194) to the
  installed one (1243), as in STATUS (Dec 4). Nothing in the repository changed for it.

### After the review (notes/review-audit-d.md: MERGE AFTER FIXES)
- **B1:** `e2e/squads-watch.spec.ts` "who's watching": Wes was a bot that only claimed a look; now he has an account that owns and wears
  the wizard hat and shades, and a bot that only sends a look shows none (old: claimed look shown → new: owned look shown, claimed not).
- **m1:** a Squads party (no looks shown) reads no locker. **m2:** a party's `look` message is dropped (the app sends none); a change of
  clothes shows at the next hello. `looks-from-locker.test.ts`: the look message after a real locker change no longer updates (old:
  showed the new hat → new: unchanged until the next hello). **m4:** the read cost in the decision note said exactly.
- **m3** (type the cores' look as `ItemLook`) and **m5** (crowd, admin and failed-read test cases) go to a follow-up.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR
