# A long evening on one page: old bosses' drawings, sounds and closed screens are let go

**What changes for players**
- **Meeting many bosses in one sitting** no longer fills the phone's memory. Each boss used to keep every frame he was drawn in until the page was reloaded. His drawings now go once four other bosses have come up, and are drawn ahead again if he comes back. The same few bosses in turn are never drawn twice.
- **Sounds:** the sound worker kept a second copy of every boss sound it had made (up to 38 MB). It keeps none now.
- **Home on a page no service worker answers** (a first visit, a hard reload): each closed home and queue was kept whole, waiting for a worker that never came. They're let go now.

No words, screens, rules or numbers changed.

**Measured** (`e2e/long-play.spec.ts`, new, by hand: one page, there and back, garbage collected before each reading)
- 19 battles, each a different boss, this change alone: pictures and sounds 275 → 183 MB, the heap 97 → 74 MB, canvases 1,749 → 441 (computer).
- With #1803 (Chandy's checkmate poses) now in main too: 95 MB and 70 MB on a phone. It rises and falls with the last few bosses met.
- Three bosses in turn, 12 battles on a phone: flat at 40 MB from the third on.
- Whole evenings (every place in turn: five laps on a computer, four on a phone): listeners, timers, sounds, workers, storage and frames flat (p95 16.8 ms). Only the bosses' drawings moved.

**Changed checks (old → new)**
- `town-baked.test.ts`, a first visit with no worker: its stand-in for `workerNever` is now `whenNoWorker`, and it also checks that a home closed while waiting leaves nothing waiting. No check removed; none in `docs/rules/eric.md` touched.
- New: `drawn.test.ts` (4) and `chandy-bar-ahead.test.ts` (1: 235 frames not ready before its fix, none now).

**How:** `characters/drawn.ts` keeps each character's drawings by its id. The "already drawn ahead" flags in 21 files are one shared `drawAhead(key)`, so a boss who comes back is warmed again. Chandy's phone bar shares his frames under its own id, so his warm-up now draws whichever figure is shown (review).

**Lane: boss.** No server, money, account or stored data.

**Tests**
- All 4,900 app unit tests passed before main was merged in; after it, the typecheck and the tests nearest the change.
- The 15 `@perf` tests that play a boss's battle, his powers or its end screen pass on the slowed phone, with main merged in. No "before" run was made.
- No other browser specs were run here: CI runs them.
- The long play stays out of CI (`leftOut` in `e2e/areas.json`): it takes minutes and measures the machine.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrJNBgjpiHho1qwLcf
