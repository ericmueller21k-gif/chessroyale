# The bosses as a system: one structure for rules, turns and screens

An independent audit and design (Nov 28, 2026). Measured on `main` at `24165dec`. No code changed. How it was measured, and its
limits, are at the end.

## In plain words (for Eric)

**The short answer.** The bosses are built on one frame, and the frame is good: every boss's rules plug into the same sockets, the
server and the screens read the same timings, and the animation code doesn't know any boss by name. I would not rebuild it.

**What's wrong.** The frame has sockets for a boss's *rules*, but none for three things bosses keep needing: a special step in
his turn (Big Boy's bounce, Smudgy's repaint, Chandy's queen lock), a pause before his move while something plays (Moo's Full
Moon, Birdie's train), and a board that shows something else in the middle of an animation. With no socket, each of those was
written by hand into the shared files, one entry per boss: once for playing alone, once for online, once for the host's device,
once for the test kit, once for each sim. So a new boss with one new kind of moment edits 20 to 40 shared files, a fix made in
one copy can be missing from the next, and the newest bosses with the most special moments (Chandy, Dash, Birdie) needed the
most fixes.

**What I'd build**, in this order:
1. **The missing sockets.** A boss says in his own file what his turn steps are, what plays while he thinks and what the board
   shows meanwhile. Solo, online, the test kit and the sims each run one loop over that, and none of them names a boss again.
2. **One sheet per boss.** Today a boss's facts sit in about 25 shared tables (his sounds, select tile, size at the board's
   side, kit, lines). They move into his own files; the shared files only gather them.
3. **Bosses off the first page load.** Every boss's rules and sounds are in the script the home page loads: a quarter of it.
   They load with a battle instead.
4. **One test harness for boss specs.** Each boss's spec starts with its own copy of the same helpers; two red runs this month
   came from a copy that missed a fix.

**What you get** (my estimates). A new boss edits his own files and about 8 short shared lists, down from 19 to 38 shared files
today, so "add a boss in about an hour of a few helpers" gets much closer. A boss's special moment is written once, so it can't
work alone and break online. The home page's script is about a quarter smaller. Nothing here changes what a player sees.

**One bigger question I'm not recommending yet:** solo and online are still two separate programs that play the same battle
(2,400 and 5,100 lines). Step 1 removes the per-boss part of that. Whether solo should run on the server's own code is worth
deciding after step 1, with numbers (section 3, phase 5).

## 1. Findings

### The one shape, and where it holds

There is one shape, in three sheets: the rules (`BossRules`, `packages/chess/src/bosses/base.ts:306`, 45 hooks), the screen
(`BossUi`, `packages/app/src/components/PowerParts.tsx:139`, 10 hooks, and `MomentUi`, `:98`) and the character kit
(`characters/kits.ts`). All 21 bosses with powers fill them in. Where a hook exists, the shared code is clean:

- The dispatcher (`boss-powers.ts`), the board layer (`board-layer.ts`), the judge and the boss brain contain no boss's name in
  their logic: passives, ultimates, the meter, allowed moves, marks on the board and the judge's view all go through hooks.
- Each moment's length is written once, in the boss's rules file (`BIGBOY_FX`, `bosses/bigboy.ts:68`), and the server and the
  screens read that number (`boss-timing.ts:74`).
- The animation core names no boss at all: `boss-beats.ts`, `sprite.ts`, `sprite-kit.ts`, `BossEffect.tsx`, `speech.tsx`,
  `KingAttack.tsx`, `LastStand.tsx`, `ResultDuo.tsx` (0 boss ids in each).

### What a boss costs today

| First merge of | His own files (lines changed) | Shared source files (lines) | Shared test files |
| --- | --- | --- | --- |
| Timber (#450, Nov 1) | 37 (3,527) | 19 (506) | 8 |
| Dash (#476, Nov 3) | 28 (3,631) | 25 (453) | 7 |
| Don Dough (#627, Nov 10) | 43 (5,264) | 38 (613) | 8 |
| Chandy (#739, Nov 16) | 18 (3,026) | 28 (774) | 9 |
| Birdie (#896, Nov 23) | 29 (6,110) | 31 (734) | 10 |
| The Stranger (#1000, Nov 26) | 13 (883) | 27 (488) | 12 |

That is the first merge only; each boss had more after it. Today a boss owns 4,300 to 10,200 lines in 10 to 26 files (the Hidden
Boss 16,700 in 42), most of it art, sounds and lines. His own files are not the problem. The shared ones are: **36 shared source
files name 15 or more bosses in code, and 12 name all 21.**

### What the base has no slot for

1. **A step in his turn** (surprising in its size). 14 kinds exist (`KNOWN_STEPS`, `packages/chess/test/boss-kit-lib.ts:67`). None
   is declared anywhere a driver can read, so each is wired by hand in 9 files:
   - `runner.ts`: 110 pass-through calls into 15 `<boss>Battle` objects, about 600 lines (`:510` to `:560`, `:1690` to `:2160`).
   - `solo.ts`, twice: the live chain, one line of eight nested `?:` (`:1944`), and the played-out rest (`:2314` to `:2355`); plus 14
     `…Turn` methods (`:1053` to `:1640`). `repaintTurn` and `waterTurn` differ only in the method they call (`:1597`, `:1615`).
   - `lobby.ts`, three times: the same chain (`:3137`), nine `request…` methods (`:2607` to `:2795`; `requestCarrots` and
     `requestQueenLock` differ in two strings, `:2675`, `:2693`) and nine branches where the answer lands (`:2797` to `:2890`).
   - `net.ts` (the host's answers, `:965` to `:983`), `protocol.ts` (`bossRequest` has 37 fields, `:1039`), the kit's driver, the
     parity test's solo and host, `boss-sim.ts`, `tower-sim.ts`.
2. **Engine work beside his move** (Babur's hoops, Folio's crease, Moo's beam, the storm): each its own named field through the
   request, the host and the answer. `hostBoss` takes 20 positional arguments (`net.ts:1113`); `BossMoveExtras` has 14 fields
   (`base.ts:567`).
3. **What plays while he thinks.** The same sum of 11 per-boss holds is written in `solo.ts:46` and `lobby.ts:2481`, and they
   already differ: solo hands every one the view, the server hands six of them the state. The same list is written a third time,
   as 13 functions, for the screen (`screens/Boss.tsx:316`).
4. **The board a moment shows.** `screens/Boss.tsx:435` to `:480` is a chain of 14 bosses where each new boss adds a term to every
   line after his (`bounceShown || splitShown || pig || alfil || hopper || …`). `Boss.tsx` imports 19 boss files.
5. **Getting ready and clearing up.** 17 `if (kit.ch.id === "…") prewarm…()` lines (`BossCharacter.tsx:315` to `:347`) and four
   per-boss resets (`:76` to `:79`).
6. **Registration.** A boss is entered in three lists in the rules package (`bosses/index.ts:29`, `boss-powers.ts:59`,
   `boss-timing.ts:3` and `:74`), two on the screen (`BossPowers.tsx:59`, `:82`) and about a dozen for his character: the kit
   inside one 1,045-line object (`kits.ts:316`), seven tables in `boss-select.ts`, three in `side-size.ts`, and every sound
   named three times (his pack, the `SoundName` union at `sound.ts:829`, the table at `:1289`: 1,150 of that file's 2,388 lines
   name a boss).
7. **A banner's window is written twice:** in the table the server times by (`POWER_BANNERS`, `boss-timing.ts:91`) and in each
   view's own `banner()` call, with a test that draws every view to compare them (`banners.test.ts:276`). It caught a real
   mismatch on Nov 27 (the storm's).

### Two programs play the same battle

`solo.ts` (2,437 lines) and `lobby.ts` (5,084, with `net.ts` for the host) each sequence a boss battle on the same runner.
Since Oct 28, 148 commits touched a boss's rules file: 41 also changed the runner, 27 the lobby, 27 solo, 20 both solo and the
lobby. `boss-kit-parity.test.ts` exists to catch the two drifting. Solo's resume (#885) took three review rounds because each
timed power kept its place by hand; that was fixed by one rule, but only on solo's side: the server has its own.

### What breaks, and why

Of 588 commits on boss code since Oct 28, 100 have a fix-like subject (a keyword match; it undercounts). Counted by what they
touched (a commit counts once per layer): the lobby, host and server bosses 32, a boss's rules file 28, a boss's component 26,
the runner 20, shared rules 19, shared screen parts 19, solo 11, the protocol 11. The three drivers together (63) outweigh the
bosses' own rules and screens (54), though the bosses' own files are six times the code.

By boss, among those built in the window: Timber 2 and the Stranger 2 (no turn step of their own), Don Dough 5, Birdie 10,
Dash 11, Chandy 14 (each with timed or engine steps the drivers had to learn). Small numbers, one direction.

From `docs/history/lessons.md`, the boss stories since Nov 9 sort into three causes:
- **A shared file drew one boss's thing for everyone** (Hollow's dark at Babur's mate, Nov 11; Chandy on other bosses' sounds,
  Nov 18): finding 6, a boss's facts living outside his sheet.
- **A moment handled in one place and not the next** (three review rounds, Nov 22; the storm showing before its scene, Nov 27):
  findings 1 to 4.
- **A test's own stand-in for a player** (a mate the test walked into, Nov 20; the same mate in a spec the fix left out, Nov 22;
  Folio's Draft, Nov 25): below.

### Two more, found on the way

- **Every boss is in the first page load** (surprising). The home page's script is one file, 1.54 MB (540 KB compressed). By its
  source map, 249 KB of it is the 21 bosses' rules files, 90 KB their sound packs, 39 KB the runner and dispatcher: 378 KB, a
  quarter. `net.ts` is on the first load and imports the rules package's front door, which re-exports every boss
  (`chess/src/index.ts`, `boss-powers.ts:59`); `sound.ts` imports all 22 packs (`:12` to `:35`). The Nov 16 split took the
  drawings off the first load; the rules and sounds stayed.
- **Each boss spec carries its own harness.** 23 boss spec files, 11,063 lines, 169 tests. `phase` is declared again in 19 of
  them, `yourMove` in 16 (word for word in the three I compared), `tap` and `play` in 9, `squareAt` in 8, `powers` in 7.
  `e2e/helpers.ts` got one shared `pickMove` on Nov 20, after two red runs from private pickers.

## 2. The structure I'd build

**The rule: a boss is his own files. Shared code asks his sheets and never names him.** Nothing here is new machinery; it adds the
missing hooks to the two bases that exist and makes the lists derive from them.

**a. Steps, declared in the rules** (`BossRules.steps`). Each step says when it comes (the start of his turn, after his move, as
the crowd's turn begins), whether it's due, what the host's engines are asked (`ask`: the candidates, the roll; none: it lands at
once), how a device answers (`answer`, run by the host, solo and the sims), how the answer is checked and applied (`apply`),
whether it is his whole turn and under the pass guard, and how long it shows. The three timed ones (Lights out, the Rush, the
Dodge) declare their timeline, their inputs and their verdict the same way. The runner offers `nextStep()`, `playStep(engines)`
and `applyStep(answer)`; every driver has one branch. The request carries `step: { kind, ask }` and the answer one value, so
a new step adds no protocol field. Every step already has a no-engine fallback ("the first pawn that can hops"), which is also
what an open tab on the old version gets during a deploy.

**b. What plays while he thinks**, as one hook on each sheet: `turnHoldMs(view)` in the rules, `turnMoments(view)` on the screen.
One sum in `boss-timing.ts` replaces the two.

**c. Four hooks on `BossUi`:** `shownBoard(view, moments, now, fen)`, `prewarm()`, `reset()`, `jolt()`. `Boss.tsx` folds over the
bosses on the side in roster order (the chain's order today) and takes the first answer.

**d. One sheet a boss per layer; the tables derive.** His kit moves to his own character file and carries his select tile, his
sounds, his reach at the board's side. His rules file declares each moment's length and banner window together, and the view's
`banner()` reads it (the comparing test goes with its cause). Each layer has one list of bosses. Numbers stay in `settings.ts`.

**e. Bosses load with a battle.** The rules package gets a light front door (the protocol, plain chess rules, what a lobby needs
before a match); the bosses, the runner and the sound packs come with the match's screens (`lazy-game.ts`), ready before the
battle's loading screen lifts, as his drawings already are.

**f. One harness for boss specs** (`e2e/boss-battle.ts`: `phase`, `yourMove`, `powers`, `squareAt`, `tap`, `play`, a frame
recorder), beside `pickMove`.

**Keep as is:**
- The base boss, the dispatcher, the board layer, the judge's hooks, the meter. This is the part that works.
- Each power's view as hand-written code. Every power looks different; a data format for animations would be more code, not less.
- `BossPowerState` and `NetBossPowers` as plain typed bags (87 and 85 fields). Newer bosses already nest theirs under one key
  (`birdie`, `chandy`, `zebra`); keep doing that. Moving the old flat fields would touch stored battles for no gain.
- The boss kit, the parity test and the smoke test: they need no edit for a new boss, and after (a) no edit for a new step.
- The Hidden Boss's own server file and phase 2. He is a one-off by design; forcing four boards into a step would bend the shape.
- Intros as data, art made on first use, moments timed on one clock, the God King's side (no boss named in it).

## 3. The plan in phases

Each ships alone and changes nothing a player sees. Hours are helper-hours and my estimates.

| Phase | What | Measured by | Hours | Risk |
| --- | --- | --- | --- | --- |
| **0. The screen's hooks** | (b) and (c): the three chains become hooks; one sum for the holds. | `Boss.tsx` imports 19 boss files and `BossCharacter.tsx` 18: both 0. The holds' sum in one place, not two. Frame by frame on Big Boy's bounce and Birdie's train, before and after. | 3 to 4 | Low to medium. The chain's order decides who wins: keep it. Targeted lane. |
| **1. Steps as data** | (a), in three jobs: the runner, the kit, the parity test and the sims; then the lobby, the host and the protocol; then solo. | A step's wiring: 9 files to 1. My estimate: `runner.ts` about 450 lines shorter, `lobby.ts` 280, `solo.ts` 250. The kit's and the parity test's battles for every boss and seed: the same positions, events and results as before. | 10 to 14 | Medium to high: it changes the request between server and host. Full lane, `xhigh`. Old runner methods stay as aliases until the last job. |
| **2. One sheet a boss** | (d): kits out of `kits.ts`, the select and side tables into the kit, sound packs that register themselves, banner windows read from the rules. | Shared source files a new boss edits: 19 to 38 today, about 8 after (the roster and his state's types, his numbers, his view's fields, the FAQ, his power's words, one list a layer, `areas.json`). `sound.ts` about 1,000 lines shorter. | 6 to 8 | Low: mechanical, and the compiler names what's missing. |
| **3. Bosses off the first load** | (e). | The first load's script: 1.54 MB to about 1.16 MB (about 540 to 400 KB compressed, by proportion). No sound or frame late at a battle's start: `perf:boss` and the frame report. | 3 to 5 | Medium: load order. Everything a battle needs is loaded before its loading screen lifts. |
| **4. The spec harness** | (f). Can run beside any phase. | `phase` declared in 19 specs: in 1. No spec with a move picker of its own. | 2 to 3 | Low: tests only. |
| **5. A decision, not a build** | Should solo run the server's lobby code in the page (one human, the device as host)? | After phase 1, count a month's commits that touch `solo.ts` and `lobby.ts` together, and solo-only fixes. If still frequent: a design note first. | 1 to 2 for the note | The build would be high: playing offline, solo's pacing, tower floors, the kept game. |

Order by payoff against risk: 0 and 4 first (cheap, and they stop two kinds of repeat), then 1 (the big one), then 2 and 3.

### Adding a boss, after phases 0 to 2

1. His line in the roster, his state's and view's fields, his numbers in `settings.ts`.
2. His rules file: his hooks, his steps, his moments' lengths and banner windows. One line in the rules' list.
3. His character file: his kit with his art, sounds, lines, select tile and reach. One line in the characters' list.
4. His screen file: his moments, board layer, shown board, prewarm. One line in the screens' list.
5. His FAQ block, his powers' words, his town home and intro (already data), his spec on the shared harness, `areas.json`.
6. Nothing in the runner, solo, the lobby, the host, the protocol's messages, `Boss.tsx`, `BossCharacter.tsx`, `sound.ts`,
   `boss-timing.ts`, the kit's driver or the sims, whatever his powers do.

## How this was measured, and its limits

- **Read:** `CLAUDE.md`, `.claude/LESSONS.md`, the director's rules, `docs/areas/bosses.md` and `god-king.md`, the boss stories
  in `docs/history/lessons.md`; the base, the dispatcher, the timing file, the runner's boss half, solo's and the lobby's boss
  turns, the host's handlers, the shared screen parts, and one boss end to end (Timber); the others by their hooks and exports.
- **Counted by script:** which shared files name which bosses (a word match on each boss's ids, comments left out; "Dash",
  "pig" and "garden" can match other words, so single counts are rough and file totals sound); each boss's own files by name.
- **History:** `main` since Oct 25 (5,152 commits). A boss's "first merge" is the first merge on `main` holding the commit that
  added his rules file. "Fix-like" is a keyword match on subjects (fix, review round, findings, flaky, stale, never, again…):
  this repo's subjects describe the change, so it misses many and catches a few that aren't fixes.
- **The first load:** one production build of `main` with source maps; each source file's share of the entry script by its
  mappings (99.8% mapped). Compressed savings are by proportion, not measured.
- **Not done:** no battle played, no e2e or frame run, no phone. I found no speed problem in battles and looked for none: Eric
  says they run smooth, and nothing in the code I read says otherwise. The line counts each phase removes are estimates.
