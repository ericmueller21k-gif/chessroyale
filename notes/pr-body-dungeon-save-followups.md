# The dungeon's save: a long offline spell keeps your run, and an older tab never replaces another device's

#1599's follow-ups (`notes/delta3-review-dungeon-save-nits.md`), all in how the Holiday Dungeon's run is saved. Lane: full (`full-e2e`).
- **Played offline, your run stays yours (Should 1).** A device remembers 60 unanswered saves (was 4), and the server takes 64 (was 8). Both in settings
  (`saveSentKept`, `saveBaseMax`).
- **Two tabs and another device, fixed at the cause.** The device's record says which other device's copy its run grew from (`took`). A tab whose run
  is older than that copy no longer sends it, nor writes it on the device. This replaces #1599's `grew` and `left`, which it covers.
- **Two tabs whose saves cross (nit 1).** An older save that waited is skipped. A refusal because this device's own later save got in first no longer silences the tab.
- **A page the browser brings back with Back (nit 2)** counts as hidden, not left: a save lost as it went is sent again.
- Found on the way: Start over cleared the device's run before writing it, and the wall of ice could write over the other tab's run. Neither does now.

## Random orders of play, 20,000 a row (real sender on every tab, the server's own check, offline spells, clocks a minute apart)
| | main | here |
|---|---|---|
| One phone: its own play lost / the tab went silent | 62 / 15 | 0 / 0 |
| Two tabs, no other device: the last-played run lost / the tab went silent | 137 / 256 | 0 / 0 |
| One tab on each of two devices: the other's play replaced | 0 | 0 |
| Two tabs and another device: the other's play replaced | 366 | 0 |

Left out: orders where both devices drew the same stamp above a fast clock (known, accepted Dec 21). Of 80,000, 4 lost play that way (main 9).

## Player-visible
- An older tab now shows the existing line "Your run was saved on another device. Leave and come back in to pick it up." No new text, nothing moves.

## Checks changed (old → new); removed: none
- `dungeon-save.test.ts`, the random orders: 600 orders, one phone alone or with a stand-in second device → 600 over four setups (one phone, two tabs,
  two devices, two tabs and another device), the same claims, plus the tab you're in never going silent.
- The same file's `visit` helper: a move is `saveRun` then `stampDevice` → `save.changed`, as the screen does it. The `base` cap test also checks D1's 100 values.
- Added: 6 unit cases and 2 in `dungeon-save.spec.ts` (two tabs and another device; Back). On main, 5 of the 6 (not the own-save case, new here) and both e2e fail.

Tests: typecheck; the dungeon's unit tests (166 pass); `dungeon-save.spec.ts` on phone and computer (20 pass).
Follow-up (left, as on main): a save refused for another device's copy is still silent until your next visit.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtoTD8A6WEZfuSYS5q
