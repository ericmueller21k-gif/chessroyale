# The migration checks: retired or sampled (Nov 30, 2026)

Eric, Nov 30: "Yes to all" (the pipeline audit's H2, a gate edit). Each check, on its evidence:

- `square-`, `edge-`, `held-`, `shield-layer-twin.test.ts`: **retired.** Each compared a rule frozen inside the test with the board
  layer; the old checks (`crossesCut`, `sawStops`, `takesShield`, `pawnOnGold`, …) left the game on Nov 18, and the design gave each
  twin "its life only". Covered now by `board-layer.test.ts`, each boss's own tests, the boss kit, `boss-kit-side` and `boss-smoke`.
- `boss-step-answers.test.ts`: **retired as a file.** It replayed the parity battles' online half; its step check now runs inside those
  battles (`stepCheck`), its "every step kind asked" on main's full run, its timed-steps test beside them.
- `boss-kit-parity.test.ts` (with its lib): **sampled, N = 4**, by Nov 27's `KIT_PAIR_SHARE` / `KIT_PAIR_ROTATE` (`pairInSample`, now in
  `boss-kit-lib.ts`). Not a twin: solo and online are both live paths. Main plays every battle; the switched-on cases always play.
  It can retire if phase 5 has solo run the lobby's code (one path).

Local vitest: the twins 257 s of test time (102 s wall) → 0; parity + step answers 71 s → 45 s (main), 14 s (a PR).
