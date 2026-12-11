Title: The match's code loads in pieces: no 0.3-1.9 s main-thread task on the way into a match

**Cause.** The match's chunk (`lazy-game.ts` → `screens/game-screens.ts` with every boss's art, kits and components) was evaluated as one main-thread task: 182 ms after home showed and 304 ms on a reload into a party's queue at 1x CPU; 0.55-1.9 s at 4x (phone, Chrome trace). About 3/4 of it was pixel art painted at import in about 16 files (Dash's figure 68 ms, Folio 45, the effects of Chub & Chirp, Ginger, Puddles, Smudgy, Grex, ...). Nov 10's lazy-art test counts animations, not parts, so this went unseen. Solo's chunk pulled the same art in too.

**Change.** `packages/app/src/match-load.ts` (new, its own 5 kB chunk) loads the match's code in order: the art files that paint at import first, each as its own chunk and task (every `characters/effects/` file by glob, ten heavy figures by name), then `characters/kits.ts`, then the screens (`lazy-game.ts`) or solo (`App.tsx`). No art code changed; everything is still in before a match shows. `<html data-match-chunk>` is still set once the screens are in. A file that won't load fails the load once, as today: the screens' "This screen didn't load" + Try again; solo's "Couldn't load the game". `lazyGroup`'s type takes a load that may give nothing (type only).

**Measured** (traces and tools: branch `stills/match-chunk-per-boss`). Longest main-thread task on the way into a match:
- Home shows, 1x: 182 → 44 ms. Party reload, 1x: 304 → 43 ms. Solo start, 1x: 52 ms (the chunk).
- 4x, alternated back to back on one machine: before 1.36-1.88 s, after 0.13-0.20 s with the kits step (the rest: one art file's own task, Dash's figure or Folio's).
- Not this PR: a solo start's first render of the match screen is a 0.7-1.3 s task at 4x in both builds (`board-foot.ts`, `OwnBoard.tsx`).

**First load.** Main 1,767.73 → 1,768.67 kB (gzip 628.31 → 628.76 kB). No module moved into main; the 0.9 kB is Vite's preload list in main naming the new piece files (Town, Colosseum and other lazy chunks import the same art). JS files 127 → 163 (the pieces); all JS 5,011 → 5,067 kB (each piece's own imports and exports).

**Player-visible changes:** none intended. No new text.

**Changed checks:** none (no test edited or removed). `e2e/areas.json`: `match-load.ts` added to `full`, beside `lazy-game.ts`.

**Tests.** Typecheck; app unit tests (3,588) pass. Locally, phone: boss smoke (Babur, Dash), `friends.spec.ts:399` (the Dec 9 party reload), `install.spec.ts:61` (the screens that won't load), `lobby-chat` (private lobby, Solo's queue), `boss-select.spec.ts:38`, plus a throwaway check of one art piece failing (no reload, "Couldn't load the game").

**Lane:** targeted + `full-e2e` (every boss's loading; `lazy-game.ts` and `match-load.ts` run every spec anyway).

**For the characters lane:** the 16 files break Nov 10's lazy-art rule (eager parts, eager frame arrays, Dash's `slam`/`fakeSmug`/`jkLaugh` without `lazyAnim`). Fixing one alone can move the paint elsewhere: making Dash's anims lazy moved 117 ms into `dash-figure.ts`, which builds his poses at import and shares his part cache.

Decision: `docs/decisions/2026-12-11-match-chunk-pieces.md`. Pages: `docs/areas/hub.md`, `docs/areas/bosses.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrWhMCiuzVcqPbzRfs
