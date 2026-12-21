# Brief: a traded crate board leaves its `equipped` row (boards nit 4, Dec 21)

Fresh helper. Opus, effort xhigh (trades and stored data). Full lane (`full-e2e` label; independent review after). New branch
`claude/board-trade-equipped` from main. `notes/briefs/rules-common.md` holds.

Found by the polish helper (#1592): a trade (`packages/server/src/ledger.ts` `moveCopiesStatements`, ~669) deletes the moved copies'
`equipped_items` rows but not the shop `equipped` row (slot='board') that names a crate-board copy. `deleteItems` (~618) has the same gap.
Today `shopState`'s LEFT JOIN on the owner hides it (the board reads as off), but the stale row stays: traded back, the board turns
itself on again; and it shows in "Download my data" if `equipped` is in it.

Do: in both statement lists, add `DELETE FROM equipped WHERE slot='board' AND item_id IN (moved ids)` scoped to the giver, in the same
batch (atomic). Check every other path that moves or removes a copy (gifts, crafting/scrap, admin removals, account delete, a market
listing if any) for the same gap and close it the same way. A one-time cleanup of existing stale rows at start (idempotent,
bounded, in the house's AFTER_COLUMNS way) if any can exist on main's data. Server tests: trade a worn board away → the giver's
row is gone; trade it back → it is not worn; the download no longer lists it. Client: the locker after a trade shows it off with
no flash.

Prove: typecheck, server and app unit tests touched, one e2e check in an existing trade or board spec. `node scripts/impact.mjs
--diff`. Push; PR body to `notes/pr-body-board-trade-equipped.md` on claude/director-notes (lane: full). Wait for CI green; report to
the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message. About an hour.
