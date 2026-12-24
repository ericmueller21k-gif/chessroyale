# A long evening on one page: old bosses' drawings, sounds and closed screens are let go

**What changes for players**
- **Meeting many bosses in one sitting** no longer fills the phone's memory. Each boss used to keep every frame he was drawn in until the page was reloaded. His drawings now go once four other bosses have come up, and are drawn ahead again if he comes back. The same few bosses in turn are never drawn twice.
- **Sounds:** the sound worker kept a second copy of every boss sound it had made (up to 38 MB). It keeps none now.
- **Home on a page no service worker answers** (a first visit, a hard reload): each closed home and queue was kept whole, waiting for a worker that never came. They're let go now.

No words, screens, rules or numbers changed.

**Measured** (`e2e/long-play.spec.ts`, new, by hand: one page, there and back, garbage collected before each reading)
- 19 battles, each a different boss, this change alone: pictures and sounds 275 → 183 MB, the heap 97 → 74 MB, canvases 1,749 → 441 (computer).
- With #1803 (Chandy's checkmate poses) now in main too: 91 MB and 67 MB on a phone. It rises and falls with the last few bosses met.
- Three bosses in turn, 12 battles on a phone: flat at 40 MB from the third on.
- Whole evenings (every place in turn: five laps on a computer, four on a phone): listeners, timers, sounds, workers, storage and frames flat (p95 16.8 ms). Only the bosses' drawings moved.

**Changed checks (old → new)**
- `town-baked.test.ts`, a first visit with no worker: its stand-in for `workerNever` is now `whenNoWorker`, and it also checks that a home closed while waiting leaves nothing waiting. No check removed; none in `docs/rules/eric.md` touched.
- New: `drawn.test.ts` (4) and `chandy-bar-ahead.test.ts` (1: the frames his bar shares are ready after his warm-up).

**How:** `characters/drawn.ts` keeps drawings by the frame, as before, and lets them go by age. The "already drawn ahead" flags in 21 files are one shared `drawAhead(key)`, so a boss who comes back is warmed again. (Kept by the character's id at first; review found Chandy's phone bar, which shares his frames under another id, had none ready.)

**Lane: boss.** No server, money, account or stored data.

**Tests**
- All 4,904 app unit tests and the typecheck pass on this version.
- `@perf`, slowed phone: 14 of the 15 tests that play a boss's battle, powers or end screen pass. Chandy's was run four times each on main and here: mean dropped frames are lower in four of his six moments and slightly higher in two (scope-in 6.7 → 7.8%, Dodge's beams 11.6 → 12.2%).
- **Chandy's test is flaky at its limit, on main too:** it failed 1 of 4 on main and 2 of 4 here, here on the Dodge beams (15% dropped, limit 15%; main's runs go from 6 to 17%). Left for its own job.
- No other browser specs were run here: CI runs them.
- The long play stays out of CI (`leftOut` in `e2e/areas.json`): it takes minutes and measures the machine.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrJNBgjpiHho1qwLcf
