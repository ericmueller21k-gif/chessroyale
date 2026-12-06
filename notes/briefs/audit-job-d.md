# Audit job D: cosmetics from the server, never the device (Opus xhigh, full lane: wallets and fair play)

From the pass-3 audit triage, `notes/audit-pass3-triage.md` on branch claude/director-notes, section "D. Cosmetics from the server, never
the device" (items 4 and 32.4). Read it first. Check each place is still real on current main before fixing it; a stale one is reported,
not changed.

The bug: the Squads lobby (`squads-do.ts`), the Squads/boss/tower/50 v 50 parties (`squads-party.ts`, `squads-do.ts`) and the Lobby hello
(`lobby-do.ts`) take `msg.look` from the device. `cleanLook` checks the item exists, never that you own it, so a modified app shows any
item to everyone. Ranked 1 v 1's `duelEntrant` already loads the look from the locker on the server: reuse that way.

## How
- One branch `claude/audit-d-cosmetics` from main, one PR. Find every place a device-sent look (pawn, hat, icon, any worn item, chat
  pack, emote) reaches other players: grep for `look`, `cleanLook` and the protocol's hello/update messages across packages/server and
  packages/chess/src/protocol.ts. For each: the server reads the look from the player's locker on connect (and again on a "look" update),
  ignoring what the device sends. A guest or a player with no account keeps the default look. One shared helper, the least code.
- A unit test per place that fails before (a device sends an item it doesn't own; others see it) and passes after.
- Keep the protocol's message shapes (a device may still send `look`; the server just doesn't trust it), so no app change is needed
  unless one is simplest. If the protocol must change, say why in the PR.
- Cost: a locker read per connect. Say what it adds (one D1 read? cached?) and keep it to one read per join.
- Short decision note `docs/decisions/2026-12-06-audit-d.md`; update the area pages whose behavior changed (fair play, the shop).
Checks: `npm run typecheck`, the unit tests of the packages you touch, and the e2e specs `node e2e/ci-select.mjs files <paths>` picks
that a fix could change. Run `node scripts/impact.mjs --diff` before pushing. Write the PR body to `notes/pr-body-audit-d.md` on
claude/director-notes (what changed per place, player-visible changes, checks changed old → new, the read cost). Push at each real step.
Don't open PRs. Commits end only with `Claude-Session: https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR`. End with a 5-line report.
