# Review: PR #1300, audit C (items 29, 30, 31, 36)

**Verdict: MERGE AFTER FIXES** (two Majors, each a few lines; nothing blocks).

Reviewed `claude/audit-c-app-bugs` at fd88f8c6 against main. Ran the three touched unit files on the branch (70/70 pass) and with
main's `account.ts`, `sw-template.js` and `duel.ts` put back: 4 fail (item 29's test and item 30's three), item 36's pin passes on both,
as the PR says. Commits end with the `Claude-Session:` line only. Docs and the decision note are in place; no images under docs/.

## Blocker

None.

## Major

**M1. Item 29: the guard now drops a stale load's *success*: the mirror of the bug it fixes.**
`packages/app/src/account.ts:393` and `:403` return before writing when a later load has started, success or not.
Failing case, checked with a probe test on the branch and on main:
1. The first load is out on a silent connection, and the splash gives up at 4 s and shows offline.
2. The player taps Try again (B) while the connection is still silent.
3. The connection comes back and A answers with config and profile. Main fills the account in at once. The branch drops the answer, and
   the account stays unloaded while B is out (up to `accountTimeoutMs`, 20 s).
4. If B's request was lost in the silence and times out, the branch ends with `failed: "offline"` and **no profile**. Main ends with
   the profile shown (plus the item-29 offline note over it).

The probe's output: branch `{"failed":"offline","profile":null}`; main `{"failed":"offline","profile":"u"}`. So the PR fixes "a stale
failure over a newer success" and adds "a fresh success thrown away for a load that later fails". It's the same flow the guard targets
(Try again after a silent first load), and it heals only on another tap. "online" won't fire, because the device never went offline.
**Fix (small):** order by answers, not by loads started. Keep `loadedBy`, the number of the newest load that succeeded:
- A success from load `n` writes if `n >= loadedBy`, then sets `loadedBy = n`. A stale success still fills the account in, but never
  over a newer success.
- A failure from load `n` writes only if `n === loads && loadedBy < n`. It's the latest load, and nothing has loaded since it began.

The catch's guard becomes `if (load !== loads || loadedBy >= load) return latestLoad;`. The success paths' guard becomes
`if (load < loadedBy) return latestLoad;`, with `loadedBy = load` set beside the `set`. Add the probe as a second test: a stale
success while the latest is out fills the account in, and the latest's later failure doesn't empty it. (The splash timer's own
`load !== loads` check can stay.)

**M2. Item 31: the cup game's own Home (and Leave) still land in Auto chess or the Colosseum, at address `/`.**
The pull-in (`App.tsx:1108-1119`) now ends a watched game, but it leaves `showAutoChess` and `showColosseum` set. Only `goHome` clears
them, and `goHome` runs only on Back to the event (`openEvent`) and the side menu. The end page's secondary **Home**
(`screens/Duel.tsx:620`) and the in-game Leave (`Duel.tsx:468`) call `onHome`, which for a Cup game is `leaveDuel` (`App.tsx:2593`,
`:844`). That function clears the duel and sets the address to `/`, and then `!match && showAutoChess` (`App.tsx:2656`) draws Auto chess
again, a fresh game. This is the triage's own "Home lands back in Auto Chess". The PR body and `docs/areas/events.md` ("so Back to the
event and Home land where they say") claim it's fixed. Only Back to the event and the side menu are.
**Fix (2 lines):** in the pull-in, beside `endWatch()`, add `setShowAutoChess(false); setShowColosseum(false);`. Being pulled into
your game leaves the page you were on, as it already leaves a watched game. Neither page survives the duel anyway: both unmount while
the duel draws, so nothing is lost. Then every exit from the game (Home, Leave, Back to the event, the side menu) lands where it says.
`goHome`'s new clears can stay. The e2e check could click the end page's Home in a second short test, or the existing test could
assert after Home instead. Either way, assert `.ac-root` is absent and the address is `/`.

## Minor

**m1. Item 36: the dodge window is the first ask's whole hold, not one round trip.**
The PR says what's left is "the round trip in which Cancel crosses the paired answer". The first ask is a long poll held up to
`CAPACITY.queue.holdMs` (2.5 s) plus the round trip (`matchmaker.ts:166`). A Cancel pressed any time in a search's first ~2.5 s, by a
player paired in that time, is answered with a delivered code (`told` → `delivered`). The app then tells Cancel, and the server
charges a dodge for a match the player never saw. The "stale" call is right on the app side: the game is never dropped silently, and
the paired answer always names its ticket (`matchmaker.ts:163/168/171`; index.ts passes `...first` through). This is ranked's leave
rules, not this PR. It's worth a line to `ranked`. A possible fix there: a Cancel that arrives for a ticket within `holdMs` of its
delivery is excused, as "pressed the moment it was found" already is.

**m2. Item 29: `return latestLoad` can wait forever where `AbortSignal.timeout` is missing (old Safari, before 16).**
`inTime()` (`account.ts:311`) gives no limit there. A stale load's promise used to settle on its own answer. Now it waits on the latest
load, which may never settle. Nothing a player sees depends on it today: App.tsx:660's `.then` only feeds the `?xp=` test switch, and
AccountTrouble awaits its own retry's promise, which is the latest load. Noted so nobody later awaits `loadAccount()` for UI on the
assumption that it settles.

## Checked and fine

- **Account (29):** `latestLoad` is assigned in the same synchronous step as the next `++loads`, so a stale load always returns a *newer*
  promise. No cycle, no self-wait. `runLoad` catches everything, so it never rejects. Sign-in and sign-out (`verifyEmailCode`,
  `signOut`) write the profile directly, not through loads, so the guard can't lose them. (A load still out across a sign-in can
  write the guest profile back over it. That race is older than this PR and isn't changed by it.) Dropping `load === loads` from
  `gaveUpOnIt` is safe now that the guard above it returns first.
- **Service worker (30):** a page is neither kept nor answered from either cache, and an older worker's kept page is fetched again and
  replaced by a real file. `res.status === 200` already excludes 206 partials. A body that errors part way fails its `put`, which is
  now caught, and nothing is kept. Real Maia files (worker JS, wasm, onnx, license) and music are never `text/html`, so nothing good is
  fetched again. The cache names (`MAIA` named by contents, the shared `brc-music`) and `prune` are unchanged.
- **goHome / endWatch (31):** `endWatch` nulls `watchingRef` before `setWatching`, so the session is disposed once, and a second call
  does nothing. `backFromWatch`'s event branch disposes through `openEvent` → `goHome` → `endWatch`, exactly once, as before. Every
  `goHome` caller (side menu `nav.*`, invites, `joinDuel`'s away path, `duelBackToStage`, the side-menu `sideNext` effect) is leaving
  the page on purpose. None sets `showAutoChess` or `showColosseum` or starts a watch before `goHome` in the same handler and expects
  it kept. Batched updates make `goHome(); setShowX(true)` end true. Auto chess's own leave confirm only applies from its side menu,
  where the `sideNext` effect already waits for `!showAutoChess` before `nav[page]()`.
