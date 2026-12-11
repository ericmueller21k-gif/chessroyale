Title: The match's code loads in pieces: no 0.3-1.9 s main-thread task on the way into a match

**Cause.** The match's chunk (`lazy-game.ts` → `screens/game-screens.ts`, every boss's art, kits and components) ran as one main-thread task: 182 ms after home showed and 304 ms on a reload into a party's queue at 1x CPU; 0.55-1.9 s at 4x (phone trace). About 3/4 of it was pixel art painted at import in about 16 files (Nov 10's lazy-art test counts animations, not parts). Solo's chunk pulled the same art in.

**Change.** `packages/app/src/match-load.ts` (new, its own 5 kB chunk): the art's shared helpers first, then every art file that paints at import (each `characters/effects/` file, ten heavy figures) as its own chunk, `characters/kits.ts` and the screens (`lazy-game.ts`) or solo (`App.tsx`), all asked for at once, so their files come together as one chunk's did. The browser runs each file once it and its imports are in, so each runs as its own task as it arrives. No art code changed; everything is in before a match shows; `<html data-match-chunk>` as before.
- `lazy.tsx`: a load that gives nothing waits for stale.ts's verdict (`chunk`): while the page loads again for it, it never settles, so a Resume's tap goes on in the new page instead of ending in its own "Couldn't load" (xp.spec:687; the race existed on main, hidden while the screens' one chunk was slower than the server's answer; forced with a delayed `/version.json`, main's `lazyGroup` fails as CI did). `stale.ts`: `chunk`'s input type only.
- Fix round: the first version asked step by step (helpers, art, kits, screens). The later steps queued behind the engines' downloads, so a reload into a live match drew its board about 1 s later (tiger.spec:435, gardener.spec:484).

**Measured.** Longest main-thread task on the way in, phone, 4x CPU (`matchpath.mjs`, branch `stills/match-chunk-per-boss`), 3 runs: home shows 101-154 ms; party reload 113-125 ms (before: 1.36-1.88 s); solo's code at most 116 ms (the solo start's 0.5 s task is the match screen's first render, both builds). Reload into a live raid, navigation to the screens in (desktop, local e2e server, 3 runs): main 0.51-0.54 s, step by step 1.50-1.65 s, now 0.65-1.12 s; with 60 ms per request: 0.61, 1.91-2.10, 1.46-1.50 s. The gap left is HTTP/1.1's 6 connections (the e2e server) over about 45 files where main had 9; production's HTTP/2 or 3 shares one connection.

**First load.** Main 1,767.73 → 1,768.67 kB (gzip 628.31 → 628.76 kB): Vite's preload list naming the piece files. JS files 127 → 163.

**Player-visible changes:** none intended. No new text.

**Changed checks (old → new):**
- `live-window.spec.ts:24` (director, 268bd3df): nodes counted from home's first look → once the match's code is in (`matchScreens`): its pieces add preload tags to the head.
- `battle-tower.spec.ts:47` (`intoTower` from home, used by :1897 only): a stylesheet whose file name has "BossCharacter" → `<html data-match-chunk>` (`matchScreens`). The same stylesheet (same bytes, hash `SNts9vK4`) is now named after another module of its shared chunk (`ChandyDodge-*.css`); a player never sees file names.
- `tiger.spec.ts:435`, `gardener.spec.ts:484`, `folio.spec.ts:305` (Babur's rings, the plants, the crease after an online reload): recording still starts at the phase; the 2-2.5 s window now runs from the screens in (`matchScreens`) instead of net.ts's phase, which comes before the screens' code can draw anything.
- `e2e/areas.json`: `match-load.ts` in `full`, beside `lazy-game.ts`.

**Tests.** Typecheck. Locally: xp:687 and :710, install:61, battle-tower:1897 (phone); tiger:435, gardener:484, folio:305 (desktop); all pass. CI on 6fb979f8: the full suite green, 1,408 passed, none flaky (`check`, unit, chess green).

**Lane:** targeted + `full-e2e` (`lazy-game.ts` and `match-load.ts` run every spec anyway).

**For the characters lane:** the 16 files break Nov 10's lazy-art rule (eager parts, eager frame arrays, Dash's `slam`/`fakeSmug`/`jkLaugh` without `lazyAnim`); fixing one alone can move the paint elsewhere (Dash's lazy anims moved 117 ms into `dash-figure.ts`).

Decision: `docs/decisions/2026-12-11-match-chunk-pieces.md`. Pages: `docs/areas/hub.md`, `docs/areas/bosses.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtTwhb3zC22KCcbT2V
