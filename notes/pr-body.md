- **Back from a tower floor under the town's loading card (Dec 9; Eric: "make sure that loading bar for the town is still happening when
  you hit ... back to battle tower").** Traced: the way back opens the floor room straight in, the street unloaded (Nov 27), from black
  with no card; nothing of the town ran after the room showed (headless: one program linked, before it showed; 60 fps after). Now the
  same card and bar ("Saving your floor…", "Opening floor 1…", "Drawing the room…": `LOAD_ROOM`) stays up until the room's frames
  settle (ShopRoom `underCard`, the town's own warm-up rule), so its shader and first draws are paid under it. The last town spot too.
- **`/town?report`: "After the card"** lines: each card's 5 longest frames in its next 10 s, over-50-ms count, and every shader
  program linked after it (`CardWatch`, `watchPrograms`): what Eric sends from his PC, where ANGLE's D3D11 compiles we can't see here.
- **3D warm-up** compiles with `compileAsync` (KHR_parallel_shader_compile polled where offered; a lost context stops the wait).
- Player-visible: the loading card on the way back into the tower (sheet: `reports/screenshots/back-to-tower/card-key-sizes.png`).
- **Checks changed (old -> new):** `battle-tower.spec.ts` first test: after "Back to the Battle Tower", new checks: the card up and down
  once with its three lines, `data-ready`, and no program linked after the card (`cardProbe`); fails before the fix (card seen 0 times).
  Unit: `town-frame-report.test.ts` +2 (CardWatch, afterFrame, the panel line). Nothing removed.
- Ran: typecheck; unit (frame report, load steps, world engine); battle-tower's two way-back tests (phone); `@perf` "Chess Town" x6
  (phone, all pass). Decision: `docs/decisions/2026-12-09-back-to-tower-card.md`.
