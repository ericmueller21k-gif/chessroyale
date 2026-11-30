## His turn holds once: solo and online by one rule (boss lane)

**The rule** (the director's call from #1086's review, S1 and S2): what plays as your move lands (every boss's `turnHoldMs`, Grex's burn) holds his turn's **first** thinking, a step's or his move's. A later thinking of the same turn waits only what's left (`bossTurnHoldMs(view, state, since)`, `since` from the turn's anchor: solo's `turnThinkMs`, the lobby's `thinkMinAt`, keyed by `turnHoldKey`). Birdie's moments are anchored at that first thinking in solo too, and a reload in a step's thinking carries them on. `thinkHold` and `stepHoldMs` are gone. Shows (a step's moment, banners, the Last Stand) and the alone discount on his move's thinking are untouched.

**Measured, from your move landing to his move landing** (online: `packages/server/test/boss-turn-hold-measure.ts`, the host answering at once; solo: the solo trace, tower floors on fake timers):

| Floor, turn | Online before → after | Solo before → after |
| --- | --- | --- |
| Each step boss alone (Big Boy, Alfil, Chub & Chirp, Chandy, Smudgy, Puddles), with or without a step | unchanged (bounce + move 7.15, cast + move 3.05/3.75, hop + move 3.13, a whole-turn step 0) | unchanged (every alone battle identical) |
| Chub & Chirp + Birdie: hop, then his move, Birdie's train up | 13.15 → **8.14** | step 1.20 → 5.01, then his move at once (same total) |
| Alfil + Birdie: his cast, then his move, the train up | 13.07 → **8.06** | phone (video): cast at 1.2 → 5.0 s, move lands 9.2 → 9.4 (8.05 + engine) |
| Alfil + Birdie / Tiger + Birdie + Chandy: a whole-turn step (fusion, queen lock), the train up | 5.01 (unchanged) | 1.20 → 5.01 (as online; it no longer cuts into the ride) |
| Alfil + Folio, Folio + Chandy: fusion / queen lock, Folio's fold up | 3.05, unchanged (by the code) | 1.20 → 3.05 (as online) |
| Alfil + Folio: cast, then move, the fold up | 9.15 → 6.10 (by the code: the fold's 3.05 held twice) | 7.30 → **6.10** |
| Zebra + Alfil: fusion, Don Dough's dough up | (not reached) | 1.20 → 1.69 |
| Big Boy's bounce with another boss's moment up | held twice → once (by the code; no run reached it) | held twice → once (by the code) |

**Player-visible.** Shorter: online, every turn with a step then his move while another boss's moment plays (−5.0 s with Birdie's train, −3.05 s with Folio's fold), and Big Boy's bounce on such a turn, solo and online; solo, Alfil's cast then move under Folio's fold (−1.2 s). Longer in solo only, to match online: a whole-turn step (queen lock, fusion, Carrot Patch, watering, Repaint) now waits for the moment it used to cut into (+0.5 to +3.8 s). Eric's floor: **Alfil + Birdie, floor 3, phone**, before and after on `stills/boss-turn-hold`.

**Proof.**
- Typecheck; `packages/chess` and `packages/server` unit tests: 182 files, 3,517 tests pass (the boss kit and parity among them, `KIT_PAIR_SHARE` unset).
- `boss-steps-trace.ts` before and after: identical (9,675 lines: every position, power event and result, the parity battles solo and online).
- Solo trace, default run: 1 turn moves (seed 923's floor, the queen lock 1.20 → 5.01 s); every position and result identical. The runner's snapshot differs only in your think time (10 ms: the harness's 100 ms tick against the 5.01 s hold).
- Solo trace, `SOLO_STEPS_WIDE=1 SOLO_STEPS_SHARED=1 ^tower`: 5 floors move (above); every result identical. One floor (Alfil + Folio, seed 980) plays another game from its 6th move: the position is the same, then the harness's scripted move for you differs (its random draw is per 100 ms tick, and the hold shifts the tick by 50 ms).
- `e2e/boss-smoke.spec.ts` on phone for the six step bosses; `frames:boss` (Alfil, phone): his move slides once, no jump.

**Changed checks old → new:** none changed or removed; no guard test in `docs/rules/eric.md` touched. New hand tool (not in `npm test`): `boss-turn-hold-measure.ts` with its config.

Decision: `docs/decisions/2026-11-30-boss-turn-hold.md`. Area page: `docs/areas/bosses.md` ("His turn holds once", the solo row, `steps`).
