# HunChess on a phone: the app's code health

Main at `7d441301`, Dec 3, 2026. I built the app and ran it on the local Worker in headless Chromium at 390 × 844, the CPU slowed 4x,
on "Slow 4G" (1.6 Mbps, 150 ms). **Measured** means a probe in `probes/` printed it (`probes/results.txt` has every run); **read**
means the code says so and I did not run it; **est.** is my estimate. No real phone was used, and nothing deployed was touched.

## 1. The gaping issues, worst first

1. **A move made on a dead connection shows as made, and is lost. The app never says the connection is down.** `send()` drops a
   message when the socket isn't open and says nothing (`net.ts:692`, `duel.ts:275`, `squads.ts:383` and `:1186`). No socket has a
   ping or counts silence, so a phone between Wi-Fi and cell keeps a socket that looks open. `submit()` turns the screen to "Move in"
   before the server has it (`net.ts:1555-1561`), and on the way back the app sends its resign and premove again but not its pick
   (`net.ts:712-715`). **Measured** (`blip.cjs`, an online raid): the pick showed "Move in. 10/50 picked · Waiting…" for 20 s on a
   silent socket (`probes/blip-silent.png`), no word about the connection on screen; when the connection came back the pick was gone
   and the turn was revealed without it. In a 50 v 50 that is a miss, and the 4th removes you with a loss. **Read:** the 1 v 1 does
   send its move again (`duel.ts:313-317`), but on a silent socket it shows your move played and your clock stopped while the
   server's clock runs. Bullet is lost on time that way.
2. **On a connection that has stopped answering, the app doesn't open at all.** The service worker asks the network for the page
   first, with no time limit, and uses its kept copy only when the request fails (`sw-template.js:186-196`). **Measured** (`load.cjs`):
   offline, home is up in 0.5 s; on a silent connection nothing is drawn in 30 s, not even the logo. **Read:** past that, the splash
   waits on `/api/auth/config` for up to 20 s (`account.ts:335`, `accountTimeoutMs`).
3. **Most requests can wait forever.** `api()` has no time limit of its own (`account.ts:204-207`); 55 of its 59 callers and 38 of
   49 `fetch()` calls pass none (counted). On the same silent connection, each of those buttons waits with no end.
4. **A boss battle lays the page out 61 times a second while nothing moves.** **Measured** (`session.cjs`, `layouts.cjs`): 183
   layouts in 3 s at rest, 10% of a desktop core, so about 40% of a phone's (est.), for as long as you think. The only animation
   running is your pawn's bob (`styles.css:26275`, keyframes at `:26286`). I did not find why it needs layout; the trace will show it.
5. **One error boundary for the whole app** (`main.tsx:97`). A render error in any cosmetic (a ride, a chat line) replaces a live
   ranked game with "Something went wrong" and a Reload button. **Read.**
6. **Up to six engine workers per battle, and nothing ends them after it.** `enginePool()` starts `min(4, cores − 1)` Stockfish, plus one
   "own" engine, plus Maia (`engine.ts:64-81`); only the town ends them (`TownPage.tsx:132`). **Measured:** 3 Stockfish, Maia and the
   sound worker alive in a solo battle on 4 cores. At the 56 MB each that `engine.ts:56` gives, an 8-core phone holds about 280 MB
   plus Maia (est.). This is where an iPhone would kill the tab. The page's own heap is fine: 12 to 30 MB over two rounds of battle
   and town, no growth (**measured**).
7. **A blip on the way into a match reloads the page to home without a word.** **Measured** (`chunk-fail.cjs`): the match chunk
   failing twice on the same build makes `stale.ts:130` reload; PLAY, OK, and you are on home with nothing picked and no message.
8. **The first load is acceptable today and nothing guards it.** **Measured:** first paint 1.9 s, home 4.6 to 4.8 s, 746 kB over
   the wire; the match's screens are in at 9.1 s. The entry is 1,626 kB of JS (574 kB gzip) and 596 kB of CSS, all render-blocking,
   and the build's size warning was raised to pass (`vite.config.ts:273`). A return visit is 0.7 to 1.1 s.

## 2. Promised, and not done

- `sw-template.js:2-3`: "the app opens instantly and solo matches work offline". Offline it does, and a solo boss battle plays
  (**measured**). On a silent connection it doesn't open (issue 2).
- Handbook (`handbook/content.ts:218`): "If your connection drops, reopen the app to get back in." The player is never told it dropped.
- `LESSONS.md:352-353`: a request the app waits on has a timeout. Four of 59 `api()` calls do.
- `LESSONS.md:55-56`: a guard that refuses an action keeps the tap or greys the button, "it never drops it silently". Every socket's
  `send()` drops silently.
- `hub.md:9-10`: the match's chunk holds "every boss's drawings, effects and powers". The first load still carries every boss's
  rules (242 kB minified), 229 kB of `characters/`, and 146 kB of crates and shop (`entry-contents.mjs`).
- `net.ts:1632-1637`: Spectate sets a flag and sends nothing, and the button then reads "from the next move".

## 3. What doesn't earn its place, and what's missing

Doesn't earn it:
- **Four hand-written socket clients** (`net.ts:582`, `duel.ts:205`, `squads.ts:330` and `:1159`), each with its own connect,
  backoff, visibility and `send`. Only one sends a move again. One shared client would be less code and fix issue 1 in every mode.
- **`App()` is one function of 2,737 lines** (`App.tsx:461-3198`) with 48 `useState`, 55 effects and 31 refs: the router, the
  queue, parties, kept games and the town's doors. Every match message runs all of it again (`App.tsx:669`).
- **`styles.css` is 31,519 lines in one blocking file.** Home downloads the crates', bosses' and town cards' styles first. A rough
  scan finds about 94 class names no source file uses (`.gk-menu*`, `.duel-clock`, `.finding-bar`, `.account-chip`).
- **59 files and 22,900 lines under `src/` that the app never loads** (esbuild's reach from `main.tsx`). Most are drawings the build
  bakes to pictures, which belong beside the bake script. A few are leftovers: `tower-banter.ts` (only its test imports it),
  `screens/Tower.tsx` (no import found), and `NetMatch`'s empty `skipReveal()` and `continueFromBreak()` (`net.ts:1630-1631`).

Missing:
- A connection state every match screen shows ("Reconnecting…"), fed by a ping.
- A default time limit inside `api()`, and one on the service worker's page request (about 3 s, then the kept copy).
- An error boundary per screen, so a broken cosmetic costs that cosmetic.
- A size budget in `check` for the entry's JS and CSS, and `load.cjs` and `blip.cjs` as tests. No spec today stages a silent
  connection; every "dropped connection" test closes the socket cleanly.
- `immutable` cache headers for `/assets/*`. The local Worker sends `max-age=0, must-revalidate` and there is no `_headers` file, so
  without the service worker every hashed file is asked for again (est. for production).

## 4. The one change I'd make first

Replace the four socket clients with one. It pings, and treats a few seconds of silence as a drop. It keeps the last unanswered
pick and sends it again on the way back, as the 1 v 1 already does. It shows "Reconnecting…" on every match screen, and "Move in"
only once the server's `moved` names you. It is the one issue here that takes a game from a player who did nothing wrong, on the
networks phones really have, and the change removes code. `blip.cjs` is its test.
