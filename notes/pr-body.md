# A party's refused Crystal Ball answers its member

The nit in `notes/delta-review-tower-shop-v2-c.md`: in a party floor, a reconnect after your pick in the same turn resets `myPick`, so the
Crystal Ball row shows live, but the room has your pick and refused the ball with no reply. A tap did nothing.

## What changed
- `packages/server/src/lobby.ts` `useItem`: a refused Crystal Ball (pick already in, or the runner's refusal) now answers that member alone
  `{ t: "crystal", key, used: false }`.
- `packages/chess/src/protocol.ts`: `used?: false` on the existing `crystal` message (an optional field, not the protocol's core).
- `packages/app/src/net.ts`: on `used: false` the God King says "The Crystal Ball can't be used now." (`ballNo`), as solo does. Nothing is
  shown and nothing is spent.
- `docs/areas/battle-tower.md` (a line), `docs/decisions/2026-12-07-crystal-reconnect.md`.

## Player-visible
A party member whose Crystal Ball the room refuses hears the God King's "can't be used now" line instead of nothing.

## Checks (old → new)
- server `tower-crystal.test.ts`, the party test: Bo's tap after his pick: no message → one `used: false` to him alone; Ann's 20 extra taps:
  no message → nothing more spent, each answered `used: false` to her alone.
- app `tower-item.test.ts`: a new check that `used: false` has the God King say the `ballNo` line and shows no hint.
- None removed. Lane: targeted (net.ts runs every e2e spec anyway).

Run locally: both unit files and `npm run typecheck`.
