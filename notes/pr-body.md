## Inventory: a tap answers at once

Eric, Nov 30: "when you tap an item in inventory it lags because it's loading, I'd rather the tap is immediate … then maybe a quick 'updating loadout'". Targeted lane (a screen with logic, the town's frame loop).

**Why it was slow** (Playwright iPhone 13, CPU 4× slower, local server; ms from the tap, 6 taps each):

| | Before: shop page | Before: shop over Chess Town | After: over Chess Town |
|---|---|---|---|
| Save sent | 3–8 | 1–5 | 3–8 |
| Save answered (local) | 23–43 | 22–112 | 32–41 |
| Pick on screen (Worn + preview, painted) | 25–109 | **666–1203** | **29–100** (before the answer) |
| Main thread busy with no tap | 0% | **~95%** (the town drawing under the layer) | 0% |

Over Chess Town (where the phone bar's Shop & crates opens the inventory) the town kept drawing frames under the opaque layer, so the answer waited 430–760 ms to be drawn. With the town's frames held the same tap drew in 50–130 ms. In production the save itself is about four D1 round trips (item check, write, the locker re-read's two waves): ~150–250 ms plus the phone's network, which the line now covers. A lighter equip answer (no holdings re-read) would save about two of them: a protocol change, left for later.

**What changed (player-visible)**
- The tapped item shows as worn the same frame (tile, preview). "Updating your look…" at the preview's bottom left until saved; its place is always there (18 px, empty when idle), across from W/B.
- A second tap while one saves: the last tap wins (saves one at a time). A failed save puts back the server's last look: "Not saved: your last look is back." for 5 s (`LOCKER_SAVE.failNoteMs`).
- Chess Town draws no frames and doesn't re-dress your pawn while a page layer covers it (the window-too-narrow pause `squeeze`, reused); it re-dresses as the layer closes.

**Code:** `account.ts` (`equipLockerItem`, `withPicks`, `lookWanted` kept over locker answers like `chatWanted`), `Crates.tsx`, `styles.css`, `town/Town.tsx` + `TownPage.tsx` (`covered`), `settings.ts` (`LOCKER_SAVE`). Docs: `docs/areas/shop.md`, `docs/areas/town-square.md`, `docs/decisions/2026-11-30-inventory-tap-instant.md`.

**Checks:** new unit test `packages/app/test/locker-pick.test.ts`; new e2e check in `e2e/shop.spec.ts` ("a locker tap shows its pick before the save answers…": save held → Worn, preview and line, line's box unchanged; last tap wins, stored after reload; a failed save puts the old look back). Ran locally: typecheck, the app's unit tests (3263 passed), that check, and town-desktop's two "over the town" tests. No checks changed or removed.

Still: `docs/inventory-tap/locker-updating-phone.png` (the save held: Worn, the preview and the line).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuhGAwz261U1gxhMQX
