## Phase 2's board is bigger on a phone

**What changed:** the phone layout of Hidden Boss's phase 2 (`PHONE` in `packages/app/src/screens/Recluse2.tsx`): your board 0.65 → 0.8 of the square, the three small boards 0.26 → 0.15, the tag row 0.06 → 0.045. The computer layout is unchanged.

**What players see:** on a phone, your board takes most of the screen. The three small boards are smaller rows above it. The hearts stay beside your board.

**Your board at 390 px wide:** not measured. Sheet stills could not be taken in this helper (see below), so the before and after sizes are left for the director to read from the sheet.

**Checks changed (old → new):** none. Phone e2e and unit tests pass with the new numbers.

**Not done:** the key-sizes stills (`stills/p2-before.png`, `p2-after.png`) were not produced. The helper could not reach phase 2 in its own script; the e2e run passed instead. The eye check on every key size is still owed.
