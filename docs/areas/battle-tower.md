# The Battle Tower (designed; being built)

Lane: the director (the rules: `god-king`; the floor art: `characters`; saving: the director, full lane). **Built so far: the
board layer (PR 1); every boss on it (PRs 2-5); several bosses in the match runner (PR 6: a runner option, `settings.bossIds`); the
climb's rules (PR 8: core `tower.ts`, a floor's start from the deal); saving (PR 9: server `tower.ts`, the routes); the solo battle (PR 10); the
town's tower is the tower, no screen of its own (PR 11b); the party (PR 12: a copy each, climbing on together, alone after; the clerk's
three ways); two lives (Nov 20); Tickets and the seal's shop (Dec 5, step 1 of the tower shop; a shop page since Dec 6: below); the
piece items (Dec 5, step 2: below); the Dice Block (Dec 6: below); v2's items (Dec 7, phase B: below); a climb's 100 start tickets and
the seal outside a climb (Dec 8: below).**
The design, its calls settled with Eric (Nov 18): [docs/decisions/2026-11-18-battle-tower-design.md](../decisions/2026-11-18-battle-tower-design.md).

## What it will be

- A climb of up to 99 floors (a skyscraper), alone or as a party of up to 4, opened from the town's clerk only (Eric, Nov 19: no home card). Each floor is
  one game from the starting position against 1, 2 or 3 bosses at once on one board (the pattern 1, 2, 2, 3 looping), taking turns
  to move, each with its own powers and meter, stronger every floor: Maia from 600, +10 a floor to floor 5, +18 to 10 (Eric, Dec 23: gentler), +50 to 20, +40 to 30,
  then +4 a floor (held about 1630 to 1710 to floor 50); a lone boss +100 from floor 11, two bosses -100, three -200 (Eric, Dec 10: more
  bosses play weaker; never under Maia's 600); from floor 51 Stockfish from 1750, +31 a floor, its best
  on floor 99 (Eric, Nov 20).
- **A boss's own floors** (`BATTLE_TOWER.bossFloors`, Nov 27): every tenth floor, 10 to 90, is the Stranger's alone (Eric, Dec 10: "every 10 levels he'll be back"; 10, 30 and 50 until then; a lone boss's strength), never dealt from a deck. His ultimates go by floor (`BATTLE_TOWER.bossFloorUltimates`, core `floorUltimates`: one list per floor of his, the last repeating; the runner hands the floor to his set-up through `settings.towerFloor`, the same solo and online): his storm alone on 10; from 20 two a battle, each once in order (Gravity Well then Soul Blade on 20; Soul Blade then the storm on 30, 50, 70, 90, or then Gravity Well on 40, 60, 80), the list's count his `ultMax` (Dec 14, docs/decisions/2026-12-14-stranger-floor-ults.md; Gravity Well's first floors, Dec 10: docs/decisions/2026-12-10-stranger-gravity-well.md). His passive goes by meeting (`BATTLE_TOWER.bossFloorPowers`, core `floorPower`: his floors take its entries one by one, the last repeating): Frostfire on 10, the Cyclone on 20 to 90 (Dec 13, docs/decisions/2026-12-13-stranger-cyclone.md; a move Eric adds for floor 30 goes in as a third entry); his floors deal as any other while he isn't ready (admins first: any climb but an admin's solo one; a test server's deals him to all) or rests. Beating him on one of them unlocks him in the Boss Battle picker: the win writes `boss_unlocks` (core `floorUnlocks`; a life spent on his floor never does), which `GET /api/tower` (`unlocked`) and the raid's and party's pick checks (`towerUnlocks`) read. Your best floor won also sets which of his ultimates he brings to Boss Battle on your device: one for each floor of his at or under it, 10, 20 and 30, each once a battle (`BATTLE_TOWER.soloUltimates`, core `ultimatesWon`; Dec 17, docs/decisions/2026-12-17-stranger-solo-ults.md; bosses.md).
- Every boss's moves are in, a few with a one-line rule; Hollow and Smudgy never share a floor, and for now neither do Smudgy + Alfil, Alfil + Grex and Dash + Smudgy (Nov 19); the Hidden Boss isn't in the tower.
- You play White (random sides later). Two lives (Nov 20, below): a floor lost, drawn or left counts and costs one, the climb going on; the
  third loss ends the run. Every floor is one snug room in HunChess's colors (the town's
  challenge room as the model: `town/shops/challenge.ts`), its number big on both side walls; you walk in to the board and the
  floor's bosses come out of the top door. Between floors you may stop: the run is saved on the server (guests too) and resumes
  on that floor; a solo floor rejoins after a reload (its page waits: crowd.md, "Coming back").
- A party (up to 4) picks every move: the most picked is played, a tie goes to the engine's best (`partyMove`, `partyCloseCp` 0), the
  Boss Battle party's no-pick rules. Every member keeps a copy of the party's climb (below, "The party").
- Built on **the board layer** (`packages/chess/src/board-layer.ts`, built Nov 18): one state per square, edge and piece, every
  boss's marks at once, the most restrictive winning, one "always a legal move" lift; today's bosses move onto it with no change
  to any boss battle (PRs 2-5).

## The board layer (built)

- **Marks:** square (`noLand`, `noPass`, both a wall, neither drawn: fire), edge (`across: "straight"`: rank and file moves only;
  `"all"`: every move whose line meets it, corners included), piece (`held`, `shieldFrom: "pawns" | "all"`, or drawn); each with
  `binds` ("both", "crowd", "bosses": the layer's `crowd` says which side is the crowd's), `until` (its last crowd turn) and `by`.
- **Functions:** `movePaths` (castling's king and rook, Chess960's too), `layerStop` (the first mark that stops a legal move:
  held, squares, edges, shields), `layerMoves` (`{ moves, lifted }`), `followLayer`, `wearLayer`, `mergeLayers`. Sawyer's
  `edgeOf` and `moveEdges` live here now.
- Calls made: [2026-11-18-board-layer.md](../decisions/2026-11-18-board-layer.md).

## Several bosses in the runner (built, PR 6)

- **The side:** `settings.bossIds` (2-3 ids, the order they take turns) starts a raid with them all, from the starting position; never
  two `BATTLE_TOWER.apart` keeps apart (Hollow and Smudgy; Smudgy + Alfil, Alfil + Grex, Dash + Smudgy for now: `docs/decisions/2026-11-19-tower-apart-pairs.md`). `MatchState.bosses` holds each one's own part (`BossOwn`: id, strength,
  powers); `state.boss` is always the boss in focus in full, with the battle's shared fields, so every boss's code runs as alone.
  `state.moved`: who made the side's last move.
- **The focus:** the bosses to move: the boss whose move comes out of turn (`BossRules.outOfTurn`: Wrangler's duel reply, Folio's
  move again after Revision), else the boss after the one who moved. The crowd to move: the boss to move next (his turn change),
  or a boss while a step of his that holds the focus is due (`BossStep.holdsFocus`): Hollow's second move, and Dash's Scramble Rush
  and his extra move after it, which come at any boss's turn change (audit pass 3, item 23).
- **Each crowd turn:** every boss's `prepareTurn` (passive, meter at `BATTLE_TOWER.rageScale`); each one's ultimate step only at his
  own turn change (after his move for a `triggerAtHisTurn` ultimate, before it for the rest), one ultimate a turn change. **An
  ultimate that can't wait** (`BossRules.ultimateNow`, Nov 19; Chandy's last chance, a mate in one open as your turn began, until Nov 26:
  no boss uses it now) runs
  its step first at any turn change, the others waiting but one the boss who just moved prepared (Wrangler's line-up is on the
  board already); its boss then holds the crowd's turn (`focusNow`), so his Dodge plays as at his own turn change. Its question
  reads the side's allowed moves (`TurnContext.crowdMoves`: every boss's steps on a copy, worked out only when a mate is on the
  board): docs/decisions/2026-11-19-ultimate-now.md. **Your mate on a floor of several is a mate** (Nov 26): Chandy's Dodge from a
  mate comes only when he fights alone (docs/decisions/2026-11-26-chandy-mate-dodge.md); his meter's Dodge still comes on a floor. A hook reading a meter outside a step reads the floor's rates
  (`Battle.rageRates`: Folio's `creaseDue`).
- **The quiet around an ultimate on a floor** (Eric, Dec 13: "it should check: is there an ult on the board? If yes, wait"; bosses.md,
  "The quiet around an ultimate"): with `BOSS_POWERS.ultQuiet.floorWide` (on), while any boss's window holds (the turn his ultimate is due,
  its turns, the turn after), every boss's powers wait: their passives at the turn change (`prepareSide` works out whether any window holds
  once every boss's ultimate step has run, on a copy of the state, `sideCalm`, then passes `calm` to each boss's `prepareTurn`), their
  steps that aren't an ultimate's, and what their turns set off (`Battle.calm`, `sideQuiet` over `sideBosses`). **Their warnings and
  ultimates wait too** (the director's call on review of #1396, item 3): as each boss's turn step runs, `sideSteps` asks whether another
  boss's window holds (theirs at this turn change, the rest as their last turn left them) and passes `floor`; `prepareTurn` then holds his
  ultimate's step as under `hold` (his meter stays full; the warning comes at his first turn change after the floor's window) unless his
  own window already holds (warned: it goes on, so two bosses never wait on each other) or his move put it on the board
  (`BossRules.prepared`: Wrangler's line-up). Dash's new Rush warning waits the same (`t.floor`), and so does Birdie's Fall. Wrangler
  prepares no showdown while the floor's quiet holds. One ultimate a turn change, as ever. `floorWide: false` gives each boss his own
  window only, the switch to revert to (docs/decisions/2026-12-13-ult-quiet.md). Checks: boss-powers.test.ts ("a floor of several", two
  tests); several-bosses.test.ts's checks that pull the admins' trigger every turn run with `floorWide` off (back-to-back ultimates of one
  boss would hold the others all battle, which a real meter, refilling from empty, never does).
- **The side's rules:** the dispatcher's `sideCrowdAllowed` (every boss's marks merged, every `crowdFilter`, one lift, the barred
  move), `sideBossAllowed` (every mark binding the bosses, his own `bossStops`, the others' `sideStops`), the judge, fair play, the
  Last Stand, and the moments queue (the view's `events`: every boss's, the one in focus first).
- **Every move reaches every boss:** after the crowd's move every boss's `afterCrowdMove` (from the boss who moved last: Folio's
  Revision may cross the move out, and then the others never see it), each with its judged numbers; after a boss's move (his extra
  move, the leapfrog hop, the Pawn Bounce's knock-back) every other boss's `followMove`, and the mover's `followedBy` when one changed (Folio's Revision never crosses
  that move out); after every boss's turn and crowd move every boss's `followBoard` (a tracked piece another boss's power moved is let
  go). A move of the side is named as any boss on it masks it (`sideMoveName`: Smudgy's hidden rook stepped as a pawn, "d6"). A
  hook's `bossToMove()` is true only for the boss whose turn it is (`hisTurn`).
- Calls made: [2026-11-18-several-bosses.md](../decisions/2026-11-18-several-bosses.md).

## The climb (built, PR 8)

- **Core `tower.ts`**, plain data and pure functions for the server to save (PR 9): `floorBossCount` (`BATTLE_TOWER.pattern` looping),
  `floorStrength(floor, bosses)` (Maia `maiaStart`, then each floor its `maiaSteps` row's step, `maiaFloorRating`, held at Maia's top; `bossesBonus` by its boss count (+100, -100, -200; never under Maia's lowest; a lone boss's only from `loneBonusFrom`, floor 11), within
  the caps; Stockfish from `stockfishFrom` at `stockfishStart` + `stockfishStep`, held at `ENGINE_MAX_ELO` on floor 98, its best on
  99), `towerPool(off)` (every playable boss: never the hidden one or one in the game for admins first; minus the kill switches).
- **A run** (`TowerRun`: `seed`, `floors` dealt so far, the last the floor to fight, `deck`, `decks`, `status` open, top or out):
  `newRun(seed, pool)`, `startFloor(run, pool)` (the only way into a floor: its bosses from the deal, dealt again if the pool no longer
  allows them; its runner settings), `finishFloor(run, "won" | "lost" | "drawn", pool)` (a win deals the next floor; floor 99 played
  through: top; a loss or draw: a life, the next floor dealt as after a win, or with none left out: "Lives", below),
  `leaveFloor(run, crowdMoves, pool)` (free before your 2nd move, `leaveFreeBefore`, else a loss).
- **The deal:** a seeded deck of the pool, in order, a new deck when it runs out: every boss once before any twice, never the same boss
  on two floors in a row, never an `apart` pair (a deck that would leave a pair waiting at its end is shuffled again).
- **In the runner** (`settings.towerFloor`, set by `startFloor`): every boss at the floor's strength (`elo` the floor's rating, no
  offset or difficulty; the brain Maia at that rating for one player or a party alike, Stockfish from floor 51; "best" from 80).
  **Bad players first** (Eric, Nov 26; docs/decisions/2026-11-26-tower-easy-floors.md): Maia's draw is the floor's (`floorDraw`,
  `carelessDraw`: temperature 2.5 and top-p 1 on floor 1, 1.6 until Dec 23, BOSS_BRAIN's 0.8 and 0.9 from floor 10), and on every Maia floor a drawn
  queen or rook move that's simply lost (`giftPieces`, `giftLoss`: boss-brain.ts `isGift`, a chess.js static exchange) is drawn again
  from Maia's other listed moves; a piece already hanging may stay so. The plan carries it (`BossBrainPlan.draw`, `NetBossBrain.draw`). A side
  core's `sideRefusal` refuses still throws in `startSide` (test switch, tests); a room never gets there (finding 7).
- Calls made: [2026-11-19-tower-climb-rules.md](../decisions/2026-11-19-tower-climb-rules.md).

## Saving (built, PR 9)

- **Server `tower.ts`**: a climb is stored on the server, a guest's too, so it's stopped after any floor and continued on any device.
  `tower_runs` (one row a climb: `seed` the server's, `floor` the floor to fight, `met` core's deal (`floors` dealt, `deck`, `decks`),
  `fight` the floor under way `{ id, startedAt, device? }` (device: the starting device's id, answered back; a party's floor `{ id,
  startedAt, lobby }`) or null, `last` the last result taken `{ id, outcome, floor, status, party? }`, `status`
  open, top, out or abandoned (only the sign-in merge set that, until Dec 14); `kind` 'party' and `members` for a party copy: PR 12, below) and `tower_best` (the highest floor won, an account and kind ('party' is the squad best), at most `BATTLE_TOWER.floors`; it only rises;
  since Dec 4 it holds climbs no longer kept, folded in as their rows go, and the bests shown add the kept climbs: `towerBests`). One open run an account and kind (`tower_runs_open`, a unique index). A run that ended
  (or was set aside by the old merge) stays until the next new run of its kind; a confirmed new run deletes the open one it replaces in
  its batch, after the best counts its floors.
- **Lives** (Nov 20, docs/decisions/2026-11-20-tower-lives.md): `met.lost`, the floors lost (each a life), and `met.won`, the highest
  floor won, written only once a floor is lost (a run with none lost is stored as before; one saved before lives reads as none lost);
  the best reads `met.won` (`soloBest`: a floor lost never counts to a best). Every run view, result and stop answers `lives` and
  `lost`; `last` keeps `lost` (a retry's answer); the download lists each climb's `lost`, and (v2) its `extra` and `queens`.
- **Routes** (`api.ts` → `towerResponse`, behind the session (a guest's cookie as anyone's), the API's rate limits and the ban gate):
  `GET /api/tower` (open runs, between floors the floor's bosses as its start will deal them now; bests);
  `POST /api/tower/run` (`newRun` from the server's seed; replaces an open run only with `confirm`, else 409 with it);
  `/floor/start` (`startFloor`, the start noted by the server's clock; one under way answers itself, `under`, and `resting` when its
  bosses no longer pass the pool; a run whose deal doesn't parse: 409 `confirm`, start a new one);
  `/floor/finish {fight, outcome}` (only the floor started, once: one statement that applies only while it's under way; won:
  `finishFloor` deals the next floor, refused sooner than `BATTLE_TOWER.soloWinMinSeconds` unless TEST_SWITCHES; lost or drawn: a life
  and the next floor, or with none left out;
  the last result taken, sent again, gets the same answer; any other result for a floor not under way is a 409 with `run` and `best`);
  `/stop {fight?, moves?}` (between floors nothing to do; mid-floor `leaveFloor`: free before your 2nd move, else a loss; no
  `moves` counts (a life, as a loss); free at any move when the floor's bosses no longer pass the pool: a kill switch since it began is our pause, not
  your leave, and its next start deals it again). Solo resting (PAUSE_SOLO) refuses a new run or floor (one under way still answers, finishes, stops); the bosses resting are never dealt. A solo result is the
  device's word (as Boss alone's).
- **No sign-in merge** (deleted Dec 14, [2026-12-14-guest-merge-deleted.md](../decisions/2026-12-14-guest-merge-deleted.md)): a
  guest's climbs and bests stay with the guest when it signs in to an account. **Download** (store `tower`:
  each climb's floors met and last result, never the seed, deck or a floor's id; bests) and **deleting** (every row):
  `account-data.ts`; the privacy policy's "The Battle Tower".
- A solo best is the device's word (as Boss alone's): it stays off any leaderboard and out of anything that pays. Every floor's result is fair play's too (`fairplay_bosses`: the boss results guard, [fairplay.md](fairplay.md)); a tower leaderboard, when one is built, leaves its flagged players out (`NOT_BOSS_FLAGGED`).
- Calls made: [2026-11-19-tower-saving.md](../decisions/2026-11-19-tower-saving.md).

## Lives (built, Nov 20)

- **The rule** (Eric, Nov 20: "it just takes you on to the next match, and it just counts. You just advance"): `BATTLE_TOWER.lives` (2) a
  run; a floor lost, drawn, or left after your 2nd move costs one and the climb goes on, the next floor dealt as after a win; the third
  loss ends it. The run keeps the floors lost (`TowerRun.lost`, `livesLeft`); a best counts only floors won (`floorsWonBest`, the
  director's call). Floor 99 lost with a life left: the climb is done (top), its best 98. The climb sim uses core's rule.
- **The party:** one count for the party, every copy alike (the room writes one result to all); climbing on together again, the fewest
  lives any copy holds (`preparePartyFloor`: each copy's floors lost below its own party floor, so a life spent in the party's room stays
  spent when the plan goes back below it, as after one member's free leave; floors lost alone come back with the floors played alone:
  the review of #839, finding 1); the plan says them once one is spent (`NetTowerPlan.lives`). A floor the party goes back to and loses
  again reads "Lost floor 2 twice".
- **Beside the board on a computer (from 900 px with a mouse: the boss's column there too, Dec 8) and a tablet held across (Dec 8, Eric's design; [2026-12-08-tower-side-panel.md](../decisions/2026-12-08-tower-side-panel.md)):**
  the column's title is three rows (`TowerColTitle`, `.tw-col-title`): "Battle Tower" (21 px), "Floor N", the hearts; the gear at the top
  right, the admins' test tools beside it, the item you carry under them, all inside the bar's 89 px (900 to 1099 px: the column is 190 px,
  "Battle Tower" a size down on the first row by itself, the tools on the right of row 3; with an item, Dec 23, "Floor N", the hearts and the tools share row 2 and the item has row 3; a boss's name a size down; from 1100 px, two or three items' words are under their icons, clear of the hearts, Dec 24). The Moves box is as tall as its room:
  from the board's top line down to 12 px over your pawn's box and the God King's head (`--mv-h`, tower.css; in a party the chat keeps 150 px
  over the team, the moves 120 px at least). Your pawn, the God King and a party's teammates draw over it, his raised sword too (Eric, Dec 8:
  "The move list should be behind the pawn and the king"; [2026-12-08-tower-side-r2.md](../decisions/2026-12-08-tower-side-r2.md)). A floor of several stands on **the turntable** (`TowerSide`): an unseen ring as wide as the space left of the board (no disc, no
  shadows: Eric, Dec 8, "They just should be standing on nothing"), the boss to move front and center at the size a lone boss has on that
  window (`fitSides` in turntable mode, which sizes your pawn and the God King as on any floor), the others on it 120° round, smaller
  (`TT_BACK`) and a touch darker, drawn behind him; a turn turns the ring the shortest way in 0.6 s, reduced motion a short fade. Each boss's words stand at his own head (speech-place.ts).
  **Two bosses stand on no ring** (Eric, Dec 10: "keep the back left front right … a back and forth rotation with 2 bosses not like a
  circle like with 3"; [2026-12-10-two-bosses-slam.md](../decisions/2026-12-10-two-bosses-slam.md)): the one to move front and on the right,
  where a lone boss stands (his drawing `SIDE_FEEL.gap` off the board, over it only where the room is short and never past a lone boss's
  `over`), the other behind his shoulder on the left at `TT_BACK`, raised by half the tallest boss's height (`TT_PAIR_UP`: the room is
  about one figure wide at every window, so he shows above the front one's shoulder); two fixed places for the floor. A turn trades
  them in 0.6 s, the one going back bowing left and the one coming forward right (`ttPairPlace`), and the next trades them back.
  Checks: `e2e/battle-tower-shared.spec.ts` ("the split bar as an accordion": the title's rows and hearts; "a floor of Alfil and Big Boy": the
  two places), `test/tower-side.test.ts` (the turntable, the pair's places).
- **The strip** (Nov 20, Eric: "it should just say Battle Tower floor 1, … right in the center"; `screens/TowerBar.tsx` `TowerStrip`): one
  centered line, "Battle Tower · Floor N", nothing else (Nov 21: the hearts left it). No floor total (nobody is to know how many floors there are),
  no next floor and no moves left (the boss card says those). On a computer it's the top of the column right of the board (Nov 21, Eric:
  "we need all that space for the boss for the bar at the top ... put it to the right above the moves black container"): the first row
  of that column's tools (`BossTools`, `.tw-col-title`: a fixed 20 px row, centered over the Moves box, level with the bar's top), the
  tools in the 28 px row under it, then the Moves box, so the bar sits right above the board; the 28 px the line took went to a taller bar,
  not the board (Eric, Nov 21, below: "Shouldn't we be making the boss thing bigger?"); on a phone it's the top stage's line, centered over the board,
  or further left where a party's "P1/2" leaves less room, so it ends before the hearts (Dec 22). The beaten bosses are on
  the tower's card only. The clerk's line asks "How high can you climb?" instead of naming the floors.
- **On screen** (nothing hidden, nothing shifts): two pixel hearts on a 9 x 8 grid (Nov 21, Eric: "drawn hearts ... like video game
  pixelated"; `components/TowerHearts.tsx`, colors in `tower.css` `.tw-px-*`), a spent one hollow, always: on a computer in the column's title
  under "Floor N" (`TowerColTitle`, Dec 8; they were beside the board's H1 square until then), at the strip's right end on
  a phone (`TowerStripLives`), the floor room's corner (`.tw-room-lives`) and the clerk's card, whose line says "2 lives left", "1 life
  left" or "No lives left" (no "No floors lost"). After a lost
  floor: "You lost floor 8. It still counts: 1 life left." and the next floor (`data-tower-result="lost"`), the room's elevator open;
  the run's end lists the floors lost ("Lost floors 8, 11 and 12. Best solo: floor 10"). The leave's confirm says what it costs. The
  result screen takes the server's word once it answers: a win sent after the floor was counted lost on another device reads as the
  loss, and a leave the server made free (bosses rested since the floor began) reads "You left floor 8. It waits for you."
  (`data-tower-result="free"`), the lobby next; a free leave whose stop answer was lost (sent again: "between", the run still on the
  floor) is free too. The clerk's words follow the setting ("You can lose twice and go on. The third loss ends the climb.", "Two lives a climb": `TOWER_WORDS`,
  a whole text for none, one and two). The party's START reads "Start together" on his card, flat with no party, so it isn't taken for your own Start (Dec 24). The clerk's plan line keeps its own 12 px / 1.3 by its selector (`.tw-desk .tw-plan`), never by which stylesheet loads
  last (the review of #839: the town's hearts made tower.css load first, and the town card's 13 px / 1.35 overflowed its three lines).
- **Extra Life** (v2, Dec 7): bought from the seal, it adds a life to your open solo climb in the buy's own batch (`TowerRun.extra`, kept in
  the run's `met`; core `runLives`, `livesLeft`, `finishFloor`), one a climb, never while a floor of it is under way, and holds no slot.
  The card greys it "Start a climb first", "Finish your floor first" or "One a climb"; the hearts show one more while it's left, the
  three in the two's room (`.tw-three`: the strip's title, the board's side and the room's corner keep their places).
- Calls made: [2026-11-20-tower-lives.md](../decisions/2026-11-20-tower-lives.md).

## Tickets and the seal's shop (built, Dec 5: step 1 of the tower shop; v2's rules, Dec 7)

v2 (Dec 7, phase A of [the v2 design](../ideas/tower-shop-v2.md); calls: [2026-12-07-tower-shop-v2-rules.md](../decisions/2026-12-07-tower-shop-v2-rules.md)):
the 20-item catalog, the counter drawn by weight, the free refresh, three held, selling back, and 5 tickets a win. Phase B (Dec 7) built
twelve more items' effects (below, "v2's items"); Spyglass and Cleanse wait, and Second Stand stays off (there). Phase C (Dec 7) built the Crystal Ball
and best-move tickets (below, "The Crystal Ball and best moves"). An item whose effect hasn't shipped is `ready: false` and never shows.

- **Tickets** (Eric, Dec 5: a tower-only currency, "we can draw our own tickets"): the wallet's `tickets`, the account's for one climb (below,
  "A climb's end takes its tickets"), moved only through the ledger (asset kind `tickets`; [accounts.md](accounts.md)). A floor WON pays core `floorTickets(floor)`:
  `TOWER_SHOP.tickets` (30 on every floor since Dec 7; it was 5, rising 1 every 20 floors), plus 1 for each best move found on it, at
  most 10, so a floor pays 30 to 40 (Eric, Dec 7; core `bestMoveTickets`, in the same op; phase C, below); lost, drawn or left pays 0. Once per floor and account
  (server `tower-shop.ts` `ticketsOp`, op `tower-tickets:<fight>:<ledger id>`). The solo finish pays in the result's own batch
  (`takeWithTickets`: the op first, its guard the floor still under way, then the result's write), so a result taken is always a floor paid,
  whatever later writes over the row's `last` (the review of #1276, M1), and answers `tickets: {earned, total}`; the same result sent again
  (`resultAgain`) only reads what it paid (`ticketsPaidFor`). A party floor's room pays each copy's holder (and a host's climb's host) before
  writing their copy, as a crate floor's crate (`payTickets`; `partyFloorWrite` `tickets`, `writeTowerEnds`: a ledger fault holds the end for
  `MATCH_SAVE.strictMinutes`, then it's written without them). Where signing in is set up only a signed-in account earns them, as XP and
  boss tokens. A solo floor's tickets rest on the device's word and are uncapped (unlike SOLO_PAY's coins and tokens), because they only buy
  tower help: revisit if tickets ever buy anything outside the tower.
- **Boingo's tower pays tickets** (Eric, Dec 14: "always pays out tickets ... 1,000 is the grand prize, and then 250, 100, 50, 25, 25";
  [2026-12-14-boingo-stack.md](../decisions/2026-12-14-boingo-stack.md)): on a floor Boingo is on, each run of his Big Top Tower pays by
  its height (`TOWER_SHOP.stackTickets`: 0-4 rows 25, 5 50, 6 100, 7 250, the top 1,000; at most `boingoStack.runsMax` runs a floor), on top
  of the height's own result, in the floor's own tickets op with its end, **won, lost or drawn**, never on a leave (free or counted). A solo
  floor's result sends your taps for each run (`stack`), and the server works each height out again (core `stackHeightsOf`: a run the rules
  can't have, 0; the device's word, as the result is), paying only the runs that fit its own clock since the floor began (each after the
  shortest gap the rules allow, `boingoStack.minGapMs`, then its own time; none sooner than `soloWinMinSeconds`; the gaps lifted where test
  switches are on or for an admin, as the win's minimum: [2026-12-14-boingo-stack-fix-round.md](../decisions/2026-12-14-boingo-stack-fix-round.md));
  a party floor's room pays the heights its runner counted (`PartyFloorEnd.stack`). The result
  records what the tower paid (`last.stack`), so a retry answers the same split, and the result screen shows them in the XP's box on a lost
  or drawn floor too.
- **A climb's start tickets** (Eric, Dec 7: "the first time you go to the shop ... he says like, oh, it's your first time. Here's an extra
  100 tickets to get you started"; [2026-12-08-tower-start-tickets.md](../decisions/2026-12-08-tower-start-tickets.md)): `TOWER_SHOP.startTickets`
  (100), once a climb, on your first visit to the seal once that climb has won a floor (server tower.ts `payStartTickets`, run by `POST
  /api/tower/shop/visit` as his page opens). Every open climb of yours that qualifies is paid (your solo climb, your own party copy: a
  party's members once each, for their own copies), op `tower-start:<run id>` (reason `tower-start`), its guard the same facts (open,
  yours, `RUN_BEST` 1 or more: `peak` keeps a copy taken back counting) in its own statement, so a second visit, two tabs or a retry pay
  once. The run keeps its id (a guest's merged in before Dec 14 too), so a guest's climb is never paid again as the account's. A host's guests hold no
  climb of theirs and get none; where signing in is set up, a guest gets none. Paid while PAUSE_SHOP rests the shop, as a floor's tickets
  are. The visit answers the card with them in it and `start: {earned, total}`; the seal says "First time at my counter this climb? Here
  are 100 tickets to get you started." (`town/seal-lines.ts` `sealStart`) and the purse shows the total. Starting a climb, or starting
  over, pays nothing until a floor of it is won, and starting over takes the old climb's tickets (below), so a restart after each floor-1
  win holds one climb's 130 at a time, never more.
- **A climb's end takes its tickets and items** (Eric, Dec 8: "The tickets are based on the run. When your run ends, your tickets go to 0. I
  should have said that."; round 6: "ticket, everything resets to 0. The tickets, the items, it's a fresh run is a fresh run";
  [2026-12-08-tickets-last-one-climb.md](../decisions/2026-12-08-tickets-last-one-climb.md),
  [2026-12-08-items-last-one-climb.md](../decisions/2026-12-08-items-last-one-climb.md)): however a climb ends, your tickets go to 0 and
  every item you hold goes (server tower.ts `endHoldings`: op `tower-end:<run id>` for the tickets, `tower-end:<run id>:<item>` for each
  item, reason `tower-end`; none written for what you hold none of). It goes in
  the batch that ends the climb, before its write and guarded by the same facts, so the two go in together or not at all and a retry takes
  nothing more: a floor that leaves it out or at the top (`finishTowerFloor`, a counted leave in `stopTower`, a party's room in
  `partyFloorWrite`, each copy's holder or a host's climb's host), a solo climb replaced by a new start (`newTowerRun`'s `confirm`: only the
  climb it read, so one begun meanwhile makes the start lose the race, asked again) and a party copy its member agreed to end for a new
  party climb (`commitPartyFloor`, the same way; that member carries none of what they held into its first floor: `preparePartyFloor`
  reads items only for members whose copies it doesn't end, the delta review of #1335, I1). Starting a solo climb over waits while another
  floor of yours is under way (your party copy's, or a host's you're in), or while the climb it ends hosts a party floor (the room writes
  that floor's end later; m1'): 409 "You're on another floor right now. Finish or leave it first." (`busyElsewhere`, looked at first and
  again in the start's own batch, where that climb is let go only while it hosts none), so the end never takes what that floor holds and a
  free leave of it can't give an item back into the new climb (m1). Each leg is minus the balance as the statement reads it (ledger.ts `zeroStatements`,
  `zeroItemStatements`), so a buy, sale, use, floor pay or start-ticket visit just before it is taken with the rest and one just after finds
  0: never below 0, never twice, and a sale racing the end finds nothing held, so it can't pay after it.
  Floor 99 won pays its tickets and then the end takes them, so a solo floor 99's result says "You have 0 tickets." A free leave never ends a climb. A
  host's guests hold no climb of it and keep theirs, tickets and items. A solo climb and a party copy open together share one purse, so
  either one's end takes it all. An item
  in use on a floor works as before within the climb (a use is taken once, a free leave gives it back); the next climb starts with none.
- **Outside a climb** (Eric, Dec 7: "if it sees that you're not currently in a run ... it shouldn't be showing you anything in the shop
  ... He can just say like, come back when you've started a run"; his own exception to "nothing hidden"): the card's `climbing` (an open
  climb of yours, solo or a party copy) false and you're not in a tower party (a host's guest holds no climb and still buys for its floors:
  Town.tsx passes `inParty`), the page is the seal behind his counter alone, his box filling it, saying "Come back once you've started a
  climb." (`SEAL_CLOSED`); no shelf, price, inventory, Buy or refresh, and a tap on him keeps that line. The server refuses a buy,
  refresh or sale sent anyway (a stale page): 409 with "Start a climb to shop." (`TOWER_SHOP_LINES.closed`, `shopClosed`) and the card,
  nothing spent or sold and the refresh kept (the sale since round 6, Dec 8: what you held went with your last climb). A buy or sale
  whose climb ended between its read and its statement, with none open now, says the same (n2). A tower party's
  page sends `party: true` on all three, since the server can't see a party between floors; a forged flag only buys at the counter's
  price or sells at half, as any buy or sale did before, so it's checked before the buy or sale, not in its statement.
- **The catalog** (`TOWER_SHOP.items`, 20 rows): each item's name, card line (70 characters or fewer), price, tier and weight, unlock floor,
  `use` (`start`, `lands`, `king`, `bought`), `ready` and, where it has one, `holdMax` (the Crystal Ball's, Queen's Return's and, since Dec 10, the Dice Block's 1),
  `perClimb` (Extra Life's 1) and `chance` (the Dice Block's 1/3: below). Built now: every item but Spyglass, Cleanse and Second Stand.
- **The seal's counter:** `TOWER_SHOP.show` (3) items drawn by core `shopStock(ledger id, roll, draw, {best, floor})` from `shopPool`, the
  items that are built and unlocked by your best floor (solo or squad), so a locked or unbuilt item never takes a slot (since Dec 11 a new player's pool is seven: the five
  commons plus Freeze and Roadblock, so a visit and its refresh don't keep showing the same few; the slots left over show empty). **An item with a `chance` of its own** (the Dice
  Block's third, Eric, Dec 8: "They weren't showing up that much for me ... About half is a lot. Maybe like ... a third of the shops show a
  dice block") is on a visit's counter by its own roll (`tower-shop:<seed>:<roll>:chance`), whatever the floor, and the free refresh never
  brings one that roll left off, so a third of visits show it from its unlock on (by weight it was on about 1 counter in 7 from floor 5 and
  1 in 5 deep, and about half the visits that used the refresh); one left off still fills a slot nothing else can. Each slot draws by weight without putting back
  (`shopWeight`: an item's weight times 1 + floor ÷ `TOWER_SHOP.scale`'s number for its tier, commons unchanged; "floor" is the
  one kept with the roll, `tower_shop.floor`, a TOWER_COLUMNS column: the floor you play next as a floor of yours ends, 1 before the first, so
  a replaced climb or a party's START never re-deals the counter; the review of #1316, m1). The account's ledger id is random and private (never the public account id, from which anyone could
  draw it), and the draw starts from the ids sorted by id (a price change never re-deals it; the card lists by price). `tower_shop.roll`
  moves when any floor of yours ends, won, lost, drawn or left counted (never a free leave), in the end's own batch before its write and
  guarded the same way (`shopRoll`): a solo result or counted leave, a party copy's write and, in a host's climb, every guest on its fight. Each item's state for you (core `itemState`): "Your hands are full"
  (`TOWER_SHOP.carry`: 3 held), "You have one" (its `holdMax`), "Not enough tickets", else Buy ("Coming soon" and "Unlocks after floor N"
  stay for the server's check only). The card still says `more` while any item unlocks deeper than your best; the page stopped showing it on Dec 8 (Eric).
- **A bought item's spot refills** (Eric, Dec 8: "I just bought an extra pawn and it didn't refresh. So when you buy an item, it refreshes
  the item that you just bought and puts a new one in its place."): a buy deals its spot one new item (core `shopShelf`), drawn by weight
  as the counter is: an item not shown at this counter yet (its first three, the refresh's, an earlier buy's new one) that its chance roll
  didn't leave off (so the Dice Block keeps its third); else one left off; else one shown before that isn't on the shelf now; a pool no
  bigger than the shelf keeps the spot's item. The spots bought are kept as `tower_shop.shelf` (a TOWER_COLUMNS column, JSON `{roll,
  draw, bought}`, read only for the roll and draw it names), written in the buy's own batch, so a reload or a second tab shows the same.
  A buy never touches the refresh: the refresh's three are its own, and a floor's end deals a whole new counter. The page shows the new
  item in that spot (no shift: the cases keep their boxes), fading in with the tower's `tw-tt-fade` (`.tws-case[data-dealt]`).
- **The free refresh** (Eric, Dec 6: "1 refresh is free every time you go to the shop"): `POST /api/tower/shop/refresh {roll}` sets
  `tower_shop.refreshed` (the roll it was used on; a TOWER_COLUMNS column) once a visit, so the counter shows draw 1: three new items
  while the pool has them (drawn first from the ones draw 0 left out), filled from the first three when it doesn't. A retry or a
  second device sees it used; a floor's end brings a new one. While the pool holds no more than the three shown (core `refreshHasNew`)
  the card says `refresh: "none"` and the server refuses it (409, the card), unused (the review of #1316, m2).
- **Holding and selling:** up to `TOWER_SHOP.carry` (3) held, one of each item going into every floor (`carriedItems`, cheapest first).
  `POST /api/tower/shop/sell {item, request, party?}` (op `tower-sell:<ledger id>:<request>`): the seal pays `TOWER_SHOP.sellBack` (half)
  of its price, rounded down (core `sellPrice`; Eric, Dec 8: "sell it for half of what you paid for it": what you hold was bought this
  climb, at its price. Round 4's `paidFor`, the latest buy's price from the ledger, and the card's `sellFor` went in round 6: they only
  mattered for items carried between climbs), refused outside a climb (above) and while a floor of yours is under way (what you hold is in it): solo, a party copy's, or a
  host's party floor you're in (its fight's `with`, every guest as the START began it; `guestOnFloor`, read through the partial index
  `tower_runs_guests`; the review of #1316, M1). The same request again answers from the ledger what it sold and paid (m4). No floor of
  yours begins while another is under way, by the same marks (`startTowerFloor`: "You're on another floor right now. Finish or leave it
  first."; a party's room gone is let go first).
- **The buy path**: `POST /api/tower/shop/buy {item, roll, draw, request}` (op `tower-buy:<ledger
  id>:<request>`: the price off your tickets, the item into `tower_items`; the ledger's guard checks the tickets, room to hold it (and its
  `holdMax`), the roll, the draw and the shelf (`tower_shop.shelf` unchanged: no other buy since) in the buy's own statement, and deals its
  spot a new item (above); a tap's retry buys once and is answered as bought even while PAUSE_SHOP rests the shop, which otherwise refuses;
  a refusal says why from the card as it is then: "The shop has new items" when the counter moved or the item is off the shelf (bought
  from another tab), one held at its `holdMax` "You can only carry one Dice Block at a time." (`TOWER_SHOP_LINES.holdOne`, Dec 10), else
  the item's own note).
  `GET /api/tower/shop` answers the card (his page reads it through `POST /api/tower/shop/visit` since Dec 8: the start tickets first), with `paused` while PAUSE_SHOP rests the shop: every Buy then greys, the why under one you could buy reads
  "Shop resting" and the paused line ("The shop is resting for a bit. Back soon.") takes the page's foot (step 2; the review of #1276, m4).
- **The shop page** (`town/TowerShop.tsx`, ShopRoom's `asideCard`, given what closes it; redrawn Dec 30:
  [2026-12-30-tower-shop-stand.md](../decisions/2026-12-30-tower-shop-stand.md)): a page over the whole room's box (a computer's middle
  column), opaque, the town drawing no frames under it (crate-open/cover.ts `holdOpening`, as under a crate opening). It's drawn as the
  lobby, the same in both themes: Back (Escape too), the SHOP sign and your tickets on the cream and gold wall; the seal behind a gold-topped
  counter, his feet never seen over it, his line in a bubble from his mouth (a tap on him: the next; his first line waits for the card: the
  start tickets', the closed shop's or a stocked shop's); a dark checkered floor.
  - **The counter** holds his three items in glass cases (`.tws-case`), each with its icon, name, tier (its color on the frame), line and its
    own **Buy** with the price: one tap buys. Why it's greyed ("Not enough tickets", "Your hands are full", "Shop resting"…) shows under it.
  - **Your items** (`.tws-place`, three, empty ones dashed): each with its tier's word and its own **Sell** for half its price; a tap on one has
    the seal say its name and line. Beside them the free refresh: **New items** with "1/1", greyed "0/1" once used or with nothing new to show.
  - **The foot's line** (`.tws-foot`): what the last tap did, the paused line, or "Finish your floor to sell it." mid-floor; else blank.
  - **Nothing moves:** every part has a fixed size whatever it says, in any language, and a reason's room is kept when there is none. The row
    with the seal takes the height left. Layouts go by the page's box (`@container seal-shop`): under 700 px wide the cases are stacked, else
    side by side; 700 px tall or less a step smaller; a big computer's a step bigger. No climb open: the cases are shuttered in place.
  **Every item drawn (Dec 7):** `components/TowerItemIcon.tsx` `TOWER_ICONS`, a `Record<TowerItemId, …>` (every item, the ones not built
  too, so an item without an icon doesn't compile), 32 x 32 each, a cream figure with a dark outline (`tws-ink`) or the item's own
  colors, drawn bare in the shop's cases; the same icons in the match's top bar chip (every item that isn't a
  piece, the Dice Block too), in the God King's menu rows and in the dice line. Its own sheet's sizes weigh nothing (`:where`), so the
  menu's and the dice line's 15 px win in any load order (Eric's phone, Dec 9: [2026-12-09-tower-menu-icons.md](../decisions/2026-12-09-tower-menu-icons.md)). His lines are a stocked shop's (`SHOPS.tower.aside.says`: the counter is never empty while you climb); as a buy or a sale goes through he
  says one of his buy or sell lines, general ones and the item's own, never the one he just said (Eric, Dec 11; `town/seal-lines.ts`
  `SEAL_BUY`, `SEAL_SELL`, `SEAL_BUY_ITEM`, `SEAL_SELL_ITEM`; the God King's hint, `SEAL_HINT`, wins over a buy's line), his start tickets' and, outside a climb, "Come back once you've started a climb." (`town/seal-lines.ts`). His chin strap and whiskers went (Dec 7): drawn large on the page they read
  as stray lines. A buy the server takes plays auto chess's reroll sound (**`acReroll`**), and a sale auto chess's sell sound (**`sell`**) (Eric, Dec 9:
  [2026-12-09-seal-shop-sounds.md](../decisions/2026-12-09-seal-shop-sounds.md); the buy's own `ticketBuy` before). The page alone, its server faked: `packages/app/tower-shop-preview.html` on `npm run dev` (`?icons=1`
  every icon, `?stack=30&tickets=30` the result's tickets in the XP's box).
  **The result screen** after a won floor (Eric, Dec 10, mockup G: [2026-12-10-tower-result-tickets.md](../decisions/2026-12-10-tower-result-tickets.md);
  `components/Ticket.tsx` `TicketsEarned`, `screens/TowerResult.tsx` `TowerTickets`, `tickets.css`): once the end screen's rewards
  sequence has ended (`EndRewards` `onDone`: after the XP bar, the coins and the quests; at most `waitMs` later), the tickets take the "XP
  EARNED" box, drawn over it (`EndRewards` `xpOver`, absolute, on that box's own three rows), so nothing on the screen moves at any step:
  "TICKETS EARNED" in its label's place, "+110" and "Win +50" fade, a small ticket with your tickets before this floor ("×0") shows where
  "Win +50" was, and every ticket earned (Dec 7: a floor pays 30, all 30 fly) shoots out and falls onto a pile where "+110" was,
  `TICKET_STACK.pile` (10) to a pile, side by side, the piles this floor fills centered under the heading from the first frame (their count
  is known before the first lands, so nothing re-centers), a papery riffle a pile (`ticketRiffle`), `gapMs` (35) apart, each flight
  `tossMs` (700); "+30" lands hanging at their right, out of the row's flow (`es-land`). After `holdMs` (450) they go into
  the small ticket one by one, top first, `inGapMs` (50) apart, each moving and shrinking for `inMs` (420; `tk-in`, its end measured as they
  go): the ticket bounces (`bounceMs`) and your total counts up by one with a tick (`questTick`) as each lands, to your tickets now, and
  stays. The count's width is its final digits' from the first frame, so the ticket never moves. A tap skips to the end; reduced motion
  shows the end at once. A party floor's total is read from the seal's card once the XP has come (`towerApi.shop`; no answer: it counts this floor's), and with it the
  crate the floor just paid you, if it did (`crate`, server `towerCrateWon`): its picture and "+1 Winter Crate" where the piles were; a
  won floor the server couldn't save shows why in the XP's place. A won floor has no line above its button (the old "+30 You have N
  tickets." row, its best-move line and "Next: floor 2 …" went); a floor not won keeps its line. The button on every floor is the gold
  arcade "◀ BACK TO THE TOWER" (`tw-back`; its name stays "Back to the Battle Tower", Nov 22), a little further from the quests than the
  cards are from each other. Your pawn stands on the front boss's soles (`--es-sole`, `lineupSole`). Where the count shows: the card and
  the result screen (the lobby and the match's top bar wait for Eric).
- Calls made: [2026-12-05-tower-tickets.md](../decisions/2026-12-05-tower-tickets.md), [v2's](../decisions/2026-12-07-tower-shop-v2-rules.md).
  Checks: server `tower-shop.test.ts` "tickets last for one climb" (each end path takes them once: started over, out by a loss and by a
  counted leave, a party's room for each member, a party's new run ending a copy and carrying none of its items in, a host's guest keeping
  theirs, the end sent again; a buy or a visit racing an end, and a buy refused by one; starting over solo while a floor elsewhere is under
  way, at the look and in its batch; two tabs ending or starting over at once; the next climb paid its own 100), `tower.test.ts` (floor 99's
  answer says 0).
  Core `tower-shop.test.ts` (the catalog, the weighted draw and its scaling, only built and unlocked items, the refresh's new
  three, the states, `refreshHasNew`, the Dice Block on a third of visits at every floor), server `tower-shop.test.ts` (a climb's start
  tickets: once per climb, never before a floor is won, outside a climb, twice by a race or a second visit, to a host's guest or a guest
  where signing in is set up, nor again once its guest signs up in place; the card's `climbing`; the visit route and startTickets 0; a sale at half
  the latest buy's price; paid once, the result and its pay one batch (a failed pay takes nothing; a
  later floor never loses it), a loss none, guests, the party's room and its retry, the counter's roll on every floor's end and its seed, the
  refresh, the buy path with its draw and why a refused buy says what it says, hands full and `holdMax`, selling, the download
  and deleting; the review of #1316: a host's guest can't sell or begin a floor mid-floor and their counter moves once, no floor begins
  beside another, the odds' floor kept through a replaced climb and a START, "none", a sale sent again, the roll in its end's batch), `ledger.test.ts` (`tower_items` a balance only ledger.ts writes), `e2e/battle-tower.spec.ts` ("the seal's shop": the page,
  each case's own Buy, a tap on him, Back; "the seal's shop v2": buy, hands full, sell and refresh, one tap each, every box on the page the
  same after each; "the seal outside a climb, and a climb's start tickets": his line alone and no shelf, then +100 on the first visit, never again; "an admin's Win this match":
  the tickets in the XP's box after the sequence, every card's and the button's box the same every frame through them, the total counting
  up by one to the total).

## The piece items (built, Dec 5: step 2 of the tower shop)

- **The three** (Eric: "the player never places anything; our engine picks where a piece lands, so it brings you back without being
  instantly game-winning"; numbers `TOWER_SHOP.pieces`): the **Extra Pawn** lands once you have fewer than 8 pawns (a ninth is a position no
  game can reach, which the engine refuses), on your third rank in front of a pawn of yours; the **Reinforcement Bishop** after your
  `bishopAfter`th move (10) while you're `bishopBehind` (2) pawns or more down in material, on your back rank; the **Comeback Knight**
  after your `knightAfter`th (12) while you're `knightBehind` (2) pawns or more down in material, on your half of the board. Both leave you
  at most 1 pawn up in material; the Bishop's edge is landing from move 11 (after your 10th), the Knight's its squares. Never while you're in check.
- **Where (chess `tower-items.ts`):** the squares its rule allows, empty and with no boss's mark (the board layer's square marks: pies,
  plants, fire, dough), where the position is one the engine reads (`stockfishRefuses`: no check on his king, never more pieces than
  promotions could make, so a third bishop or knight waits while you have all 8 pawns), the piece not left hanging, no more of your material
  hanging than before, no mate in one it didn't leave already (`itemCandidates`, pure: the server, the host and solo work out the same
  list); `looks` (8) of them in a seeded order, each searched at `nodes` (20,000). The engine takes the gain (your expected score after
  against before, both your move, in pawns of log-odds, as Alfil's Slam measures) in `swing` (1 to 2) nearest `target` (1.5), else the
  one nearest the window (`pickItem`). Measured from level positions: a pawn 0.55 to 2.09; a bishop or knight 6.4 to 7.9 (a piece up
  reads as nearly won, so both wait until you're 2 pawns down: [the decision](../decisions/2026-12-05-tower-piece-items.md), call 4).
- **In the match:** the runner's own step (`itemStep`, offered by `MatchRunner.dueStep` as your turn begins, after any boss's step; not a
  boss's sheet), so it runs as every step does: solo on this device's engines (`play`), a party floor's room asking its host
  (`answerStep` by the kind `towerItem`; the server lands only one of its own squares, anything else the first of them, as with no engine).
  It lands as a base at its ply, the landing kept in `MatchState.towerItems` and the view's `towerItems`, its moment `item` in the boss in
  focus's queue. One item a step, each its own moment: a party's second item can land at the same turn's start, after the first, or on a
  later turn. A party member who left, was kicked or never came (`LobbyCore` as the battle begins and as anyone leaves:
  `MatchRunner.dropTowerItems`) has their item dropped before it lands (`gone` in `MatchState.towerItems`): it never lands, so it's never
  used and stays theirs. If the host was weighing it, that ask ends and the next item is asked afresh under a new key (`dropGoneItems`,
  then `nextRound`), so the host's late answer about the dropped item is ignored.
- **On screen** (`components/TowerItem.tsx`, `TowerItemChip.tsx`): the bosses think while it's weighed; then its moment, a screen of its
  own (`own`): the banner ("Tower item", the item's name, what it does; the piece in the boss's place: PowerBanner's `by`) until
  `ITEM_BEATS.dropAt`, then the piece falls onto its square with Alfil's landing's drop and thump; the board leaves the piece off until
  then (`itemShownBoard`: each landing by its own moment, never the turn's first, so a party's second piece never shows during its own
  banner). The top line shows your item from the floor's first frame, its piece and name, greyed with what it waits for
  now, one condition at a time (`pieceItemWait(id, crowdMoves)`: the Bishop's "Wait: move 11" and the Knight's "Wait: move 13", the move
  it can land on, until then, then "Wait: 2 pawns down"; the Extra Pawn's "Wait: a pawn lost"), lit "Landed" as its own moment's piece
  comes down (by its square, never the turn's first item; never as the rules' state changes; while another step is weighed, lit if the
  screen's own view has it landed already, so a party's first item stays lit while the second is weighed): a phone's under "Battle Tower · Floor N" (10 px, the hearts
  level with the title), a computer's in the tools' row of the column beside the board (name over state). Checked at every key size: the
  widest words, "Reinforcement Bishop · Wait: 2 pawns down", fit a 360 px phone's line, the chip about 225 px of its 242 (Dec 6: "Waiting:" became "Wait:" after CI's Chromium cut the longer words by 2 px; the e2e
  measures every item's words there, and anything longer needs shorter words). v2 (Dec 7): with several items, one small icon each, lit as
  it lands (the Dice Block as it's rolled), and only the next one's waiting words, no name (`.ti-many`), so it stays one line. The God
  King's menu lists every item you carried in under "Items" (`itemRows`; "Your items" until Dec 9): the Dice Block's Roll live on your turn, a piece item
  greyed with its waiting words ("Wait: move 11.") or "Landed."; with any, his menu opens with no charges left too.
- **Carried and used (server):** a solo floor's start reads what you hold (`tower-shop.ts` `carriedItemsOf`: one of each item, `n > 0`, up
  to 3, cheapest first) into its fight (`Fight.items`; a fight from before v2 kept `item`, read as one) and settings (`towerItems`, holder
  "you"); a party's START reads every member's (`carriedItems`, holder their account, seat order: each member's items are their own, a
  host's climb too). Each is used when it lands, once per floor, account and item (op `tower-use:<fight>:<ledger id>:<item>`, only while
  one is held): solo by the device (`POST /api/tower/item/use {fight, item}` as it lands, and the result's or stop's `used: [ids]`: its
  word, as the result is; KeptFloor.used), a party by the room as it lands (`LobbyCore.takeItemUses`, the room's `towerQueue` before the
  ends). A solo use applies only while its floor is under way. A floor lost, or left counted, after it landed still uses it; one left free
  (before your 2nd move, or our pause) is as if it never began: the stop gives back each item its landings used (`leaveFreeWithItems`, op
  `tower-back:<fight>:<ledger id>:<item>`, once each, in the same batch as the leave's write: all or none; a use arriving meanwhile stops the
  batch and the leave is read again), and they land again on the replay. One that never lands keeps it for the next floor. A buy is refused while a solo floor of yours whose item
  has landed is under way (`usedMidFloor`, in the buy's pre-read and its ledger statement), so the give-back never leaves you holding four. Fair play's record of a solo floor carries an item that landed (`fairplay_bosses.item`, the first of the floor's with a use in the ledger; since phase C also `items`, every one it used, and `helps`, the moves a Crystal Ball helped; a party floor's row the same from its room):
  [fairplay.md](fairplay.md), "The boss results guard".
- Test switch `?item=1` (TEST_SWITCHES, a test game): the floor starts after 1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.Nf3 Nf6 and the move and
  material rules hold at once. Players' text: the card's lines (`TOWER_SHOP.items`: "2 or more pawns down"), the Handbook's "The Battle
  Tower's shop".
- Calls made: [2026-12-05-tower-piece-items.md](../decisions/2026-12-05-tower-piece-items.md). Since the Dice Block's review (Dec 6) the
  guard counts your pieces in the air and a piece never lands on a square a boss hides or tracks (`ItemMarks`, below). Checks: chess
  `tower-items.test.ts` (the squares over 160 seeded positions, checked with chess.js: never check, hanging, a mate in one it made or a
  ninth pawn; never a marked square; the rules; the pick; each item landing once through the runner with the boss kit's checks on every position; the host's answer
  checked and the fallback; a gone holder's item dropped; real Stockfish's gains), core `tower-shop.test.ts` (the waiting words), server
  `tower-items.test.ts` (carried in, used once on every path, kept when it never lands, given back by a free leave in the leave's own
  batch, a buy refused while a used item's floor is under way, a party member's own; a leaver's, a kicked member's and a no-show's kept,
  through `LobbyCore`; a dropped item's ask ended and the next asked afresh, the late answer ignored; `paused`), `fairplay-bosses.test.ts`
  (the floor's item, the review page, strongest and highest without it), anticheat `boss-guard.test.ts` (helped wins counted, named on the
  reason line), app `tower-item.test.ts` (a party's two items at one turn's start: the board and the first holder's chip),
  `e2e/battle-tower.spec.ts` ("the piece items": each item lands, its banner, drop and
  chip, every waiting word whole at 360 px, used on the server, given back by a free leave; "the seal's shop": a Buy greyed while resting).

## v2's items (built, Dec 7: phase B of the tower shop)

Calls: [2026-12-07-tower-shop-v2-items.md](../decisions/2026-12-07-tower-shop-v2-items.md); numbers `TOWER_SHOP` (`pieces`, `extraTimeSeconds`,
`roadblockMoves`, `slowTurns`, `sleepyMoves`, `sleepyEvery`).
- **The pieces** (chess `tower-items.ts`, step 2's code): the **Pawn Pair** as the Extra Pawn, up to `pairLands` (2) a floor, one a turn
  (`TowerItemPlay.lands`); the **Reserve Rook** after your 15th move at 4 pawns down and **Queen's Return** after your 12th at 6 down, on
  your back rank (a rook leaves you at most 1 up, a queen 3). The queen only on a square no boss piece attacks, where it attacks none of
  theirs (`quiet`). Queen's Return is held one at a time, and once a climb (the review of #1318, m1): one that landed counts on the climb
  (`met.queens`) in its floor's counted end's own write (server `queenOn`, anyone's use op on the floor; a free leave gives it back
  uncounted), and a held one then goes into the climb's floors off (`settings.towerItems`' `off`, the solo fight's `off`, never its
  `items`): it never lands, and the menu and the chip say "One a climb".
- **The God King's menu** (core `KING_ITEMS`; chess `tower-uses.ts`; the runner's `useTowerItem`, `useRefusal`): on your turn, once a floor,
  never your move; the turn is then dealt again as after a roll (solo `useItem`, a party's `{t: "item"}`: `LobbyCore.useItem`), the time
  spent on the move so far charged to the bank first (the runner's `chargeTurn`, solo `dealAgain` and the room's `chargeTurn`, rolls too;
  the review's m4), so a used item never gives it back.
  **Extra Time** adds 5 minutes (300 s) to the bank (a party's team clock); **Lullaby** empties every rage meter and calls off a warning (never an
  ultimate under way), and what a boss keeps of his own toward one (`BossRules.warned`/`calm`: Dash's warned Rush, Folio's crease line,
  Chandy's, a lone Wrangler's and Birdie's own meters; m5); **Hush** quiets the next turn change at which a passive, an ultimate, a
  warning or a warning of his own would come (`prepareItems`: `prepareTurn`'s `quiet`, worked out on a copy against the loud run; the
  passive's timing goes on and an ultimate due empties his meter and calls off his own warning; spent only then, `used.quiet`). A quiet
  turn change skips only the ultimate's step and the passive: `everyTurn` still shows what his move did (`TurnContext.quiet` holds Dash's
  Rush; M1). Hush waits while an ultimate runs, unless it's his last for good (`ultimateSpent`, `ultCapped`); **Extra Strike** is his Strike
  with no charge (`callStrike`'s `free`; the move goes on); **Freeze** and **Roadblock** pick the bosses' best move as their step
  (`USE_STEP`, the host's engines online) and hold its piece (the Dice Block's Freeze: its look, length and shield; as it lands, Ginger's bolt
  and crackle and his ice forming, and the God King's line or the boss's naming the piece (critical and kept: never dropped behind his opening line), Eric, Dec 9:
  [2026-12-09-freeze-line-and-dice-sound.md](../decisions/2026-12-09-freeze-line-and-dice-sound.md)) or bar its square for
  their next move (a square mark binding the bosses, drawn `.tw-roadblock`), both read through `diceMarks`, and never used with nothing to
  hold (useRefusal's `full`; the view's `nothing`). A use is a power turn for fair play (`usedOn`). The menu's rows: live with what each
  does, else "Used on this floor.", "Wait for your turn.", "Already struck this move.", "Their meters are empty.", "No piece of theirs to
  freeze now.", "No square to block now.", and a Queen's Return off the climb "One a climb."; the chip's token lit once used.
- **The floor's start** (core `START_ITEMS`): used as the first turn is set up (`startItems`). **Slow Start** quiets the turn changes
  before `firstPassive + slowTurns` (7), nothing gathering from time; **Sleepy Bosses** plays the bosses' 1st, 3rd, 5th, 7th and 9th moves as
  the Strike's weaker move (`sleepyMove`, the kind "stagger", whatever brain plays them), never one the God King claims as his Strike
  (`bossLast.staggered` only with `staggerNext`; m3). A start item two members carry uses the first holder's copy only (m2).
- **A party member's free leave** (`partyFloorWrite`, `guestEnd`): the items of theirs the floor used are given back, first in the leave's own
  batch (server `giveBackFree`, never a rolled Dice Block), as a solo free leave's are (m2). That holds when a guest's free end is written
  after the host's end has cleared the fight (an admit who never came, or a guest who left free after the host did): `guestEnd` still gives
  back, once by each give-back's op id (the delta review's m-a). A guest's counter moves only with a counted end, theirs or the host's (m7,
  kept). A member the party kicks keeps their admit, marked `revoked` (their pass no longer gets in), so one who never came is still told
  their free end as the floor ends (`takeTowerEnds`; phase B's leftover, fixed in phase C: before, the kick deleted it, so their used start
  item never came back and their copy's fight stayed set).
- **Waiting:** Spyglass and Cleanse need each boss's kit to say when his powers come and what Cleanse clears (the design's boss-lane step
  3f). **Second Stand stays off** (Eric, Dec 7): `ready: false`, so it never shows ([2026-12-07-second-stand-off.md](../decisions/2026-12-07-second-stand-off.md)).
- **The champion's save** (Eric, Dec 23: "We need to turn back on the God King saving in Battle Tower"): his Last Stand comes on every floor, once a
  floor, solo and party, by Boss Battle's rules ([god-king.md](god-king.md)). Here he gets up again (`lastStand.back`): his charges and
  your items keep working, and nothing turns into power-ups. He sits out while an item's hold is on the board (Freeze, Roadblock, the
  Dice Block's: `itemsAlter`), as for a boss's power. [2026-12-23-tower-save.md](../decisions/2026-12-23-tower-save.md).
- Checks: chess `tower-items.test.ts` (the new pieces' squares and rules, and every tower boss with powers), `tower-uses.test.ts` (every
  menu and start item against every tower boss with powers through the kit, every turn change's everyTurn shown and the Hush spent only on
  a power; Dash's Rush and Folio's line called off; Freeze refused with nothing to hold; one start item copy; an `off` item never lands),
  server `tower-dice.test.ts` (a party's `item` message, the bank charged), `tower-items.test.ts` (Queen's Return once a climb, solo and
  party; a party member's free leave), `tower-shop.test.ts` (Extra Life, the download's `extra`), app `boss-clock.test.ts` (solo's bank
  charged), `tower-item.test.ts` (the menu's greyed rows), `tower.test.ts` (the lives), `e2e/battle-tower.spec.ts` ("v2's items").

## The Crystal Ball and best moves (built, Dec 7: phase C of the tower shop)

Calls: [2026-12-07-tower-shop-v2-crystal.md](../decisions/2026-12-07-tower-shop-v2-crystal.md); numbers `TOWER_SHOP.helpedMax`, `bestMove`.
- **The Crystal Ball** (`crystal-ball`, held 1, a king item: core `CRYSTAL_BALL`, `KING_ITEMS`): from the God King's menu on your turn
  ("Shows the 3 best moves."), before your pick. The server spends it first, then your device shows the engine's 3 best moves now (of the
  moves a power allows) with the 50 v 50 power-up's arrows and numbers until your move goes in; the clock doesn't stop and no power-up is
  spent. Solo: `FloorPlay.askBall` sends `POST /api/tower/item/use {fight, item, ply}` (server `useCrystalBall`: the use op, its ledger
  source `tower:<fight>@<ply>`, held and the floor under way; the same ply again answers yes, any other no), and only on its yes does
  solo's `useCrystalBall` mark it used (`TowerItemPlay.used.by`) and show the lines (`ballHint`; a reload on that turn shows them again).
  A no, or no answer, has the God King say "The Crystal Ball can't be used now." (`godKing.ts` cue `ballNo`), so a tap never does nothing.
  A party: the `item` message, the room's `useItem` (not once your pick is in: its row greys "Your move is in.", `UseNow.picked`), its
  `crystal` reply to that member alone (net.ts shows the lines; a reconnect on that turn too); used once as it's used (`takeItemUses`).
  A refusal answers that member alone `{ t: "crystal", key, used: false }` and net.ts says the `ballNo` line, as solo does (e.g. a
  reconnect after your pick shows the row live, but the room has your pick; Dec 7, `2026-12-07-crystal-reconnect.md`).
- **The helped move** (chess `tower-uses.ts` `helpedOn`, `helpsBy`): its user's move that turn. It isn't a power turn (`usedOn` leaves the
  ball out), so the turn isn't dealt again, but no move that turn earns a best move for anyone (`helpedTurn`): a party sees each other's
  picks, so a teammate could copy the helped one (the review of #1319, m2). One a move, and at most `helpedMax` (3) a floor whatever the
  floor's list holds (useRefusal's `helped`); in play one goes in, so it's 1.
- **Best moves** (chess `tower-best.ts` `bestMoveFound`, the design's rules): your 9th move on, the judge's best by a gap of 0.10 or more and
  played, not a recapture on the square just taken on, not out of check, not decided (best between 5% and 95%). The runner finds them as
  each tower turn finishes, before its move lands (`bestMovesNow`), and counts them once the move has landed and no power crossed it out
  (Folio's Revision; `countBestMoves`, `MatchState.bestMoves`, the view's `bestMoves`; the review of #1319, m1): each person's own, at
  most 3, never on a power turn, the God King's move, a flag, a Last Stand or a helped turn. Solo's result sends the count (`bestMoves`, the device's word);
  a party's won ends carry each member's (`PartyFloorEnd.best`). Paid in the floor's ticket op (`ticketsOp`), so once and only on a win.
- **The result screen:** a floor's best-move tickets are in its "+N" beside the piles; since Dec 10 there is no line for them (the row it
  sat in went: [2026-12-10-tower-result-tickets.md](../decisions/2026-12-10-tower-result-tickets.md)).
- Checks: chess `tower-best.test.ts` (the rules; the bank at the design's gap: 120 of 960; the runner's count, none before move 9, at most
  3, never a helped turn, for any member; never a move Revision crossed out; the cap with five balls listed), server `tower-crystal.test.ts` (the ask and 50 more, the boss record's
  items and helps, best moves paid once and capped, a party's ball told to its user alone, once, a refusal too, and each member's best moves paid), app
  `tower-item.test.ts` (the row, greyed once your pick is in; the line's words; the `ballNo` line on a refusal), `e2e/battle-tower.spec.ts` ("the Crystal Ball").

## The Dice Block (built, Dec 6)

- **The item** (Eric, Dec 6; numbers `TOWER_SHOP.dice`; calls: [2026-12-06-dice-block.md](../decisions/2026-12-06-dice-block.md)): `dice-block`
  in the seal's shop (`TOWER_SHOP.items` has its price and unlock floor; since Dec 8 its own `chance`, a third of visits, never its weight:
  "The seal's counter" above), carried as any item, and held one at a time (Eric, Dec 9: "Only allow 1 dice block in your inventory at a
  time"; `holdMax` 1, so the counter greys it "You have one" and the server refuses a second:
  [2026-12-10-dice-one-held.md](../decisions/2026-12-10-dice-one-held.md); a floor carries one of each item, so one roll a floor was
  already the most for each player, one per member on a party floor). You roll it once a floor from the God King's menu on your turn, never
  in check; the roll doesn't use your move. Six faces: pawn 45%, boss move 33%, knight and bishop 7%, rook 5%, queen 3%; a face that can't
  land now is greyed on the cube and left out (with all 8 pawns only the boss move can land). A boss move by tier (Weak 55, Decent 30,
  Strong 12, Ultimate 3 of a boss-move roll), then one of that tier's moves; nine in the pool now (holds: Freeze, Moonbeam, Rapid Fire,
  Super Freeze, Moonbeam Flurry; edits: Lasso Drag, Leapfrog, Tusks, Gnaw).
- **The roll** (core `tower-dice.ts` `diceDraw`, pure): from the floor's dice seed (settings.towerItems' `seed`: the server's, from the
  run's seed and the floor's id; a party's from the run's seed, a draw made at each START and the holder, so a floor dealt again rolls
  afresh) and your moves made, over what can land (chess `tower-dice.ts` `diceCan`). Kept as it's drawn (`MatchState.towerItems[i].roll`),
  so a reload rolls the same; used then (the solo device's `/api/tower/item/use` with the roll, drawn again on the server and logged when
  it doesn't match; a party's room through `takeItemUses`). A free leave never gives a rolled one back, and uses one whose own use never
  reached the server (its stop says `used`).
- **Landing** (chess `tower-dice.ts` `diceStep`, the runner's own step after the piece items' as the turn begins): Roll sets the dealt turn
  aside (solo `rollDice`; a party's room, the `dice` message, `LobbyCore.rollDice`), the roll lands as the step (solo on this device's
  engines; a party's room asks its host, `answerDice`, the server landing only one of its candidates, else the first), and the turn is dealt
  again with its full clock. A piece face: on your ranks 2 to 4 (a pawn) or your half, the piece items' guards, the engine's pick in their
  window. An edit lands as a base. A hold: his pieces held for his moves (`diceMarks`, merged into the runner's `bossAllowed`), and a held
  piece of his that isn't a pawn can't be taken by your moves while it lasts (the same marks, binding you: `crowdAllowed`); a caught square
  lets go once any move since the hold landed (`done.ply`) has left it or landed on it. Fair play counts the roll's turn and a hold's turns
  as power turns (`diceTurn`).
- **What the side's powers hold** (`ItemMarks`, from the runner's `ItemEnv`; the piece items read the same): nothing lands on a boss's
  marked square; no roll catches, moves, eats, hops over or fuses a piece a boss hides or tracks, or lands on its square (`hidden`: Hollow's
  dark, `bosses/index.ts` `trackedPieces`: Smudgy's hidden rook, split halves, Tusks pawns, elephants, gold); and your pieces in the air
  (`aloft`: Alfil's Slam) count in the engine's guard, so nothing put down makes a ninth pawn once they land. The runner follows the board
  after the dice step on a floor of several. [The review's fixes](../decisions/2026-12-06-dice-block-review-fixes.md).
- **On screen** (app `components/DiceBlock.tsx`, `dice.css`, `dice-lines.ts`): the God King's menu (BossDock `CommandMenu`): his commands, a
  gold line, "Items", Roll ("Dice Block. Doesn't use your turn."), greyed with why ("Used on this floor.", "Not while you're in
  check.", "Nothing can land now.": the view's `nothing`, the runner's `diceRollable` through `diceAny`); with a Dice Block his menu opens
  with no charges left too. The cube over the board's middle, 1.7 squares wide, half a square up
  (`DiceHover` while the roll is weighed; the moments `dice` and `diceCast`, each on a screen of its own: tumble, land, ribbon, then the
  piece's drop, or the reel and the move on the board). Its own voice (sound.ts `diceSpin`, `diceLand`, Eric's "muted" pick, Dec 9): C6
  and G5 in turn every `TOWER_SHOP.dice.sound.stepMs` (50; 40 or 60) while it tumbles and while the reel spins, three G5s as it lands and
  as the reel stops, then the piece's thump. Test switch `?unlimited=1` (only where the server has TEST_SWITCHES on, never production): the
  Dice Block is carried in on every solo floor, held or not, and refills once a turn of yours: rolled this turn, Roll greys "Dice Block.
  Roll again next turn." ([2026-12-09-tower-menu-layout-and-unlimited.md](../decisions/2026-12-09-tower-menu-layout-and-unlimited.md); once a
  turn since Dec 10: three on one turn showed "Something went wrong", the step's memo reading the last roll's ask, its key now naming the
  roll: [2026-12-10-dice-one-held.md](../decisions/2026-12-10-dice-one-held.md)). A party's members each rolling on one turn: each landing's
  moment has a key of its own (`momentsOf`), so each one's sounds and line play.
  It spins fast and evenly, about a quarter turn a note of its spin (9 and 6 whole turns at `stepMs` 50: DiceBlock.tsx `SPIN`), then slows
  smoothly for 1 s (Eric, Dec 9: "spin faster, like way faster ... like 1 second quick slowdown to stop"), in the tumble's same 2.5 s.
  It tilts toward you in the air and lands flat, the face drawn square to you
  (Eric, Dec 9: [2026-12-09-dice-lands-flat.md](../decisions/2026-12-09-dice-lands-flat.md)). A boss move plays on the board as its boss
  plays it, from the reel's end, in the cast's 1.4 s (`DiceCast.tsx`, Eric, Dec 9: [2026-12-09-dice-cast-on-board.md](../decisions/2026-12-09-dice-cast-on-board.md)):
  Ginger's bolt and ice, Moo's beam and crescent, Chandy's rounds and dizzy stars, the hop's arc, Wrangler's tug, Alfil's fusion, Timber's
  teeth; a hold's mark (his ice, beam or stars) stays on each piece it holds (`DiceHolds`; `db-held db-<kind>` on the piece marks which;
  never on a square a boss hides now). The cube, the holds and Roadblock's barrier are drawn once, from the view's top level (`ItemBoard`,
  BossPowers.tsx): a floor of several's boss parts carry no items; the dock's words ("Rolling the Dice Block…", then the result in 25 characters or fewer, a hold's with the
  count it caught); the boss's line from the shared reaction lines (none of them another speaker's); the
  top line's chip ("Dice Block · Roll from the God King", lit "Rolled"). Test switch `?dice=FACE|MOVE` (TEST_SWITCHES): that face or move
  whenever it can land.
- **The seal's hint:** after the first Dice Block bought in a run, "Tap your champion in a match to use it." in his bubble, once a run (server
  `tower-shop.ts` `sealHint`, `tower_shop.hinted_run`).
- Checks: core and chess `tower-dice.test.ts` (chess: the sweep against every tower boss with his powers live and floors of three, the kit's
  checks on every position and nothing hidden or tracked touched; B1's case, M2's and m1's; the switch once a turn, and a roll's ask its own,
  Dec 10), server `tower-dice.test.ts` (M1's free leave, m2's seed, the hint's mark over a sign-in), `tower-shop.test.ts` ("an item's own
  limit": a second Dice Block greyed and refused with the seal's line), app `dice-words.test.ts` (the words at 1 to 5 pieces, the menu's
  greyed row, the switch's "Roll again next turn."), `tower-item.test.ts` (a party's two rolls on one turn, each moment its own key),
  `e2e/battle-tower.spec.ts` ("the Dice Block": the landing flat after 8 whole turns or more, and since Dec 9 its Freeze on a floor of two,
  Ginger's bolt and ice; "v2's items": the clock's "+10" not drawn while the God King's menu is open; and
  its `@perf` roll on a slowed phone).

## The solo flow (built, PR 10's battle; PR 11b's flow, Eric, Nov 19)

- **No tower screen** (PR 10's `/tower` page out of the flow, its code kept unused at Eric's word): the clerk's card (`town/TowerDesk.tsx`: Start, or Continue: floor N with a small
  End run that asks (Dec 11: it ends your solo run and starts none, `POST /api/tower/end`, server `endTowerRun`; until then "Start over",
  which started a new run and sent you up) → you walk into the elevator → the floor room (`shops/tower-floor*.ts`: N on its walls, you to your mark, its bosses out
  of the elevator one by one, the pieces up, the zoom; a floor that is the Stranger's alone plays his own entrance, about 10 s: out of the
  elevator slower, his two lines in the town's bubble, his blades drawn as the pieces come up: `tower-floor.ts` `STRANGER_ENTRANCE`, `ownEntrance`, the scene's `entrance`, `bubble.ts`; Nov 27) His lines change each meeting (Dec 13, Eric: "new lines for his greeting and his exit … different things for the first 5 times you see him"): `strangerMeeting(floor)` in `characters/stranger-lines.ts` picks the set by floor (`floor / 10`, so 10 is the 1st meeting and 50 the 5th; from floor 60 on he keeps the 5th's). `STRANGER_FLOOR_LINES` (entrance) and `STRANGER_FAREWELL_LINES` (farewell) hold one pair per meeting; the first pair of each is the Nov 27 line. Test: `test/stranger-meetings.test.ts`. [2026-12-13-stranger-meetings.md](../decisions/2026-12-13-stranger-meetings.md)) → `enterTowerFloor()` → Boss alone's battle (`TowerBar.tsx`) → the
  end screen ([2026-11-20-end-screen.md](../decisions/2026-11-20-end-screen.md): `useTowerEnd` in `TowerResult.tsx` puts "Floor 3 cleared!" / "Floor 4 lost · 1 life left" in the headline, the floor's bosses 1-2-1, the next floor's line and one button, Back to the Battle Tower (Eric, Nov 22), live once the server has the result) → the floor room on your mark, straight in (Nov 27: the street not loaded again; Dec 9: loaded quietly as the result shows, so no card, else under the town's loading card, the room shown once its frames settle; town-square.md, "Straight into a building"): won (or a life spent), the elevator open
  (Up to floor N+1), a blinking arrow on the floor before it. The climb over: the lobby instead, facing the clerk (below, "The climb's end"). The room's table is solid: held keys
  walk you round it (Nov 21: [2026-11-21-tower-room-arrow.md](../decisions/2026-11-21-tower-room-arrow.md); town-square.md, "Floor room"). Bests on the lobby's board. Between floors leave by the way down or Back. A match's address is `/tower`: a reload rejoins it
  (`brc.tower.solo`, the restore). A start carries this device's id (`brc.tower.device`, kept in `fight`): a lost start answer is still its own. Calls: [2026-11-19-tower-solo-screens.md](../decisions/2026-11-19-tower-solo-screens.md), [2026-11-19-tower-flow.md](../decisions/2026-11-19-tower-flow.md).
- **The climb's end (Dec 20, Eric: "you appear right in front of the clerk guy, and he just says ... wow, 22 floors, like nice job";
  [2026-12-20-tower-climb-end.md](../decisions/2026-12-20-tower-climb-end.md)):** a climb that's over (its last life spent, or the top;
  solo or party) ends on "Climb over" (`TowerEndView.title`) over the floor's line ("Floor 4 lost · no lives left"), with a card at the end
  screen's width (`TowerClimb`, `.tw-climb`, `data-testid="tw-climb"`): the floor reached and floors cleared big, the bosses beaten on the
  way (TowerBar.tsx `Beaten`, the last 9), and "New best!" once the server says so (its row kept). Its Back opens the lobby on the square
  facing the clerk (`enterRoom`'s "straight" with `atKeeper`), his card closed, never the floor room; as it shows (`shopReady`) he says a line
  naming the floor and then a come-again line, in his bubble (the lobby's scene, `tower-scene.ts` `towerLobbyFx`'s `labels`, from the host's
  `tower.clerk()`: Town.tsx `clerkS`; timing `SHOP_FEEL.clerkEnd`; his card opening ends them, Dec 24; his name tag waits while he talks, as any shopkeeper's does, `ShopRoom.tsx` `drawKeeperTag`). The lines and their pure picker: `characters/tower-clerk-climb.ts`
  (by floor 1-3, 4-10, 11-25, 26+, a new best, the top; never his last pick). A floor won or a life spent with lives left goes back to the
  floor room as before. `?clerkend=22` (admins testing) opens the town in the lobby with his lines for floor 22; the end page's scenes are
  `tower-climb-over` and `tower-climb-best`. Checks: app `test/tower-clerk-climb.test.ts`; `e2e/battle-tower.spec.ts`, the lives test's end
  (`__towerClerkSay`).
- **A party's floor straight into its battle (Dec 24):** everyone joins the match room as the zoom starts (Town.tsx `floorGo`), and the floor room stays up until the
  battle can be drawn (App.tsx `floorWaits`), never the lobby's invite page; zoomed out again after `zoomHoldMs` while someone is slow. A reload there: the splash. While it waits, Back and the way down leave the match for the clerk (Town.tsx `floorLeave`), and after
  `waitWordsMs` a line over the lives names who's missing (tower-cards.tsx `RoomWait`). A START heard as you go out of the tower, or outside it, goes
  straight into the battle (`onPartyFloor`, Dec 25); one whose walk up you left is forgotten.
- **A floor whose battle won't load (Dec 23):** down to the lobby, which says so (Town.tsx `floorGo`); the floor stays under way, no life spent. If Start then loads the page again (an older browser), it goes into that floor by itself (App.tsx `floorStarting`).
- **His farewell (Nov 29; the lines per meeting, Dec 13):** the first time you beat the Stranger, he's still in the floor room as you come back (on the boss's mark), says "Don't think that was my real strength." (his first meeting's line; each later meeting has its own pair, `strangerMeeting`), a beat, turns and walks out by the way down, saying "I look forward to our next battle." at the door; then the blue "The Stranger is now available in Boss Battle" (moved off the end screen). About 10 s; you can walk meanwhile, but the floor room's ways out (the elevator's Up, Down to the lobby) wait, greyed, "The Stranger has something to say first." under them, until he's gone (Nov 30: going up as he talked cut it off). Played to its end he's gone from the room for good, and never drawn once a floor's walk-in has begun (Nov 30: he stood on his mark again beside floor 11's bosses). Pending on the server from his first unlock (GET /api/tower `farewell`: `boss_unlocks` without its `farewell:stranger` row, written by POST /api/tower/farewell at its end), so a reload, leaving, a failed POST or another device plays it (and its notice) again in the next floor room you're in; it plays only while the page shows (hidden: stopped, unseen never cleared; shown again: from its start); his notice closes as the floor room changes; a floor to fight there walks in after it and the notice's OK (not a party's floor going in). `?farewell=1` replays it (admins). `tower-floor.ts` `STRANGER_FAREWELL`, the scene's `farewell`, Town.tsx `floorShown`. [2026-11-29-stranger-farewell.md](../decisions/2026-11-29-stranger-farewell.md), [2026-11-30-stranger-farewell-floor.md](../decisions/2026-11-30-stranger-farewell-floor.md).
- **Its rooms on the rooms' one path (Dec 9, [decision](../decisions/2026-12-09-rooms-one-path.md)):** the lobby is the town's one return point (`shops.ts` `ShopDef.returnPoint`): left for a floor or by closing the app, the town opens back in the tower. Back from a floor and the last spot are the same call (Town.tsx `enterRoom`'s "straight"; `towerBack` settles the floor's result first). The rooms name their own scenes (`ShopDef.scene`) and cards (`ShopDef.cards` → `town/tower-cards.tsx`: the clerk's desk, the seal's shop, the elevator's and the way down's buttons, the floor room's lives), loaded with the room and ahead of it by `tower-ahead.ts`. The floor room's back button leads to the lobby (`ShopDef.back`). The climb's own flow (the elevator's run check, the walk-in, the match, a party's floor) stays in Town.tsx.
- **Its music (Nov 19):** the tower's own theme (`tower-loop`, themes.json's `tower`) plays in the lobby and the floor room (`shops.ts`: its home's theme; Town.tsx `towerBack` starts it back in the room). A floor's battle plays one of its bosses' themes, picked at random as it starts and kept for the whole match and a reload (tower.ts `FloorPlay.music` → `KeptFloor.music`), avoiding the themes of the last `MUSIC.towerRecent` (5) floors on the device (`brc.tower.music`), else the least recent (`pickFloorTheme`). [2026-11-19-tower-music.md](../decisions/2026-11-19-tower-music.md). **Since Dec 20 that pick only starts a playlist:** the floor's bosses' themes in turn, round and round for the whole match (App.tsx `musicBattle` → music.ts `MusicBattle.playlist`; `playlistOf` drops themes themes.json lacks and ones sharing a loop, so a one-theme floor loops as before). Each theme plays one pass (its intro, then its loop once through: `passEnd`), then the next starts from its top at that end, fading in over `MUSIC.crossfadeMs` (2.5 s) as the last fades out (`crossfadePlan`). The next theme's bytes are fetched as the one before starts and decoded `MUSIC.listDecodeAheadMs` (15 s) before its turn (`listSchedule`); one that doesn't load is skipped (`listSkip`). Music off at a turn: no turn taken. A reload starts the list again from the kept first theme. A party floor does the same, its first theme kept per match in the tab (tower.ts `partyFloorTheme`, `brc.tower.partyMusic`). [2026-12-20-tower-floor-playlist.md](../decisions/2026-12-20-tower-floor-playlist.md). Off with every room's music on Nov 23, back for the tower alone on Nov 28 (`ROOM_OWN_MUSIC`, `shops.ts` `roomMusicOn`; [2026-11-28-tower-room-music.md](../decisions/2026-11-28-tower-room-music.md)).
- **The seal's shop (Dec 5):** across the lobby from the clerk (his mirror: shelf on row 1 with the "SHOP" sign the game writes, `SHOP_TOWER_SHOP_SIGN`; the clerk's counter's plaque says "FRONT DESK",
written the same way, Dec 13, `SHOP_TOWER_COUNTER_SIGN`, a `low` sign the seal's tag needn't keep under; counter on row 3; the seal at (6.5, 2.7) on (6, 2) and (7, 2), his tag kept under the sign's frame on screen (`signLow`)), a harbor seal in the clerk's gold cap and bow tie (`characters/tower-shopkeeper.ts`, drawn from its art at its own size: idle, a wave as his card opens, talk while his line shows). Tag and card "Shop"; his card is his shop since Dec 5 (above, "Tickets and the seal's shop"); his lines show in his shop page's bubble (a tap on him: the next). A room's second keeper is `ShopDef.aside` (room.ts `Room.aside`, `inAsideRange`, tap kind "aside"; ShopRoom figure 7, `__shopAt("aside")`, `__shopAside`); a room may write several signs (`RoomArt.signs`). [2026-12-05-tower-shopkeeper.md](../decisions/2026-12-05-tower-shopkeeper.md); checks: app `tower-floor.test.ts` ("the tower's shopkeeper"), `e2e/battle-tower.spec.ts` ("the seal's shop").
- **Tap only, and the staff walls (Dec 9, Eric: "running up to either counter in here should not trigger it to open the menu"):** the clerk's
  card and the seal's shop open only from a tap on him or his counter (from afar, the tap walks you there and opens it); walking up opens
  nothing, and the chat's "Go to the tower" and a reload land you by the clerk with his card closed (`ShopDef.tapOnly`, the lobby alone:
  every other shop still opens on walk-up). Two short walls close off the clerk's and the seal's areas, from each counter's inner end back
  to the back wall, each with a closed staff door; nobody walks behind the counters (town-square.md, "Lobby").
  [2026-12-09-tower-tap-only.md](../decisions/2026-12-09-tower-tap-only.md); checks: app `tower-floor.test.ts` ("the staff walls"),
  `e2e/battle-tower.spec.ts` ("the seal's shop": walked up to each counter, no card).
- **The restore (audit 2):** kept as each round begins, with your move in (Nov 22: a reload on its reveal can't take it back; and as it's accepted, before it's scored: `KeptGame.pending`, played as that turn's move on the rejoin, the review of #885, I2; with the God King's call in it, D5) **and** as a power-up is used (`KeptGame.powerUp`: a rejoin's turn starts with it spent, its hints fetched again; D4) **and** through Chandy's Dodge with the time into it and your vote (`KeptGame.dodgeMs`, `dodgeVote`: as each round closes and as the page goes; a rejoin carries the round on from there, never reopening it; D2) **and** as each step of the bosses' turn has played (solo.ts `nextRoundIn`), so a reload
  rejoins after his reply; **the clock** (the director's call): the time used on your turn is kept with the game as the page is hidden
  or closed (`KeptGame.turnMs`) and given back as used on a rejoin, and while the page is hidden your turn's clock stands still (no time
  passes while you're away); the floor's XP game id is kept (`KeptFloor.xp`) and a rejoin goes on with it, never a new one
  (xp.ts `noteFloorGame`). [2026-11-19-tower-audit-2-fixes.md](../decisions/2026-11-19-tower-audit-2-fixes.md).
- **Hollow's wrong tries and the quests (Nov 20):** a wrong try into the dark keeps the floor as it happens (a reload has the same bulbs out); a floor counts for XP and the profile but never the boss quests (the result's `tower`, core `soloQuestMode`). [2026-11-20-tower-hollow-quests.md](../decisions/2026-11-20-tower-hollow-quests.md).
- **A shared floor's screens (audit 2, finding 1):** the view's top level is the boss in focus; each boss's own part (`side.bosses`, his own
  ice too) is drawn as he would be alone (`boss-side.ts`: `sideOf`, `partsOf`, `partOf`, `moverOf`, `plyMoverOf`, `onSide`): `PowerBoard`
  once a boss with his own moments, his decor, gold, elephants, dark and the power-specific board animations from his part; every
  moment names its boss (`PowerEvent.boss`, the view only), so its banner, caster and words are his and his bubble shows by his part of
  the bar (`speakerOf`: a line keyed by his id); `refusedLine` asks every boss on the side; the move list's faces by ply
  (`side.movers`, from `MatchState.movers`) and "Ginger is thinking…" name the boss. One boss: unchanged.
- **Hidden information on a shared floor (Eric, Nov 21: Smudgy's rook showed on Grex's turn):** what a boss hides is read from his
  own part whoever is in focus: Smudgy's mask (`camo.ts` `camoOf`, for every screen, solo and online) and the home page's live window
  (`lobby.ts` `hiddenRook`, the side's bosses); the reveal after your move draws every part's board layer (`Crowd.tsx`), so Hollow's dark
  stays on its squares while another boss is next. Checks: app `camo.test.ts`, `tower-side.test.ts`, server `smudgy-lobby.test.ts`,
  e2e `battle-tower-shared.spec.ts` ("a shared floor with Smudgy"). [2026-11-21-smudgy-shared-mask.md](../decisions/2026-11-21-smudgy-shared-mask.md).
  Another boss's rook move of the hidden rook reveals it (`followRook`); under `?paint` the others never move it (`paintHeld`, so the
  e2e stays deterministic: [2026-11-27-flakes-shared-rook-dough.md](../decisions/2026-11-27-flakes-shared-rook-dough.md)).

- **Eric's playtest fixes (Nov 20):** Wrangler has no ultimate on a floor of several (`BATTLE_TOWER.noUltimate: ["pig"]`: the runner marks
  his powers `noUlt` as a shared floor starts; his meter stays on the bar empty and dimmed, aria "Rage: no ultimate in the Battle Tower");
  alone on a floor he keeps it, once, as in every mode (`showdownMax` 1, Eric: "if wrangler is solo in battle tower he fires his ult off
  still ... make sure in all modes for him he can only ult once a game then it turns gray"). Babur's pump on a shared floor (`BossUi.towerProp`): a phone's in his card of the split bar (where a lone bar has it,
  Nov 21's accordion, below), a computer's beside his figure by the board (`TowerSide`, 2x); one pump on the page. Sawyer's cut and gap over the square highlights on every screen (bosses.md). Checks: `several-bosses.test.ts` (every
  `noUltimate` boss on a floor of two; Wrangler's one showdown on a lone floor and off the tower) and `e2e/battle-tower-shared.spec.ts` ("a shared floor of Babur and Wrangler").
  [2026-11-20-tower-fixes.md](../decisions/2026-11-20-tower-fixes.md).
- **A floor of three: one ultimate each (Eric, Nov 22:** "when there's 3 bosses, they should each be maxed out at 1 ult ... They only ult
  once each at most"; Smudgy had ulted twice). `BATTLE_TOWER.ultsOnFloorOf: { 3: 1 }`: the runner puts `ultMax: 1` on every boss's powers
  as a floor of three starts (`towerUltMax`, beside `towerNoUlt` and `towerNoAdd`; solo and the party's room alike, a restore keeps it, the
  view carries it), on top of his own cap (the lower wins). The dispatcher's `ultCapped` (bosses/base.ts) gates it for every boss: once his
  one has come and its effect is over, his ultimate's step never runs again, his meter holds empty (nothing gathers, the God King's strike
  adds none; Folio's line is never asked for), the admins' trigger refuses (the ⚡ goes, as for a spent boss). On screen his meter stays on
  the bar, empty and dimmed, titled "Rage: no more ultimates on this floor", whoever he is (a lone Smudgy's goes after his last; here it
  stays). The ultimate only: Ginger's Super Freeze and Dash's Scramble Rush keep their own caps (the Rush, on the rage meter at half, can
  no longer come after his one Time Scramble; it nearly always comes first). Floors of one and two: unchanged. The FAQ's rage meter
  section says it. Checks: `several-bosses.test.ts` ("a tower floor of three, one ultimate each": every tower boss, and the four still to
  come, on floors of three with the trigger pulled every turn, none ults twice, and the same floors off the tower do).
  [2026-11-22-tower-three-ult-cap.md](../decisions/2026-11-22-tower-three-ult-cap.md).
- **Shared floors' moments audited (Eric, Nov 21):** every boss's powers and ultimate and the God King's move and strike on floors of
  two and three, phone and computer, against a lone battle ([2026-11-21-tower-shared-audit.md](../decisions/2026-11-21-tower-shared-audit.md),
  its table). A boss's own moment draws him once: the boss screen passes its caster (`casterOf`; else the boss to move) to the split bar
  and the side figures (`.tw-casting`), and his figure alone hides as a lone boss's does (a phone: every moment he casts; a computer: while
  the moment draws him on the board), keeping its box. The reveal screen (your move's, the God King's move and strike: `Crowd.tsx`) draws
  every boss's figure (`SideFigures`), every boss's board layer and the hearts. Nobody is dimmed: the yellow outline and TO MOVE mark the
  boss to move. A figure's box is the union of every frame of his idle (`drawnBox`), never clipping. On a computer the floor's title is in the
  bar's row beside it (two rows, 52 px, under the bar's 89), the bar 28 px taller than a boss battle's, in the board's room (`board-size.css`,
  `--bd-room` 151 px), so the board is main's size and place and nothing scrolls at any window. Checks: `e2e/battle-tower-shared.spec.ts` ("a shared
  floor's moments"), `test/tower-side.test.ts` (every boss's box). Left: a computer's cast animation in place on the side figure.
- **A boss's own-screen moment on a floor of several (Eric, Dec 10: "elephant ulted and didnt even do the animation"):** a moment that
  plays on a screen of its own (`MomentUi.own`: Alfil's Tusks and Slam, Big Boy's Bounce, Boingo's funhouse, Hollow's and Dash's extra
  move, the Dice Block's landings) is judged on each boss's own part with only his own events (`momentsOf`'s `ownAsks`), never on the side's
  merged list, whose last event is often another boss's (Big Boy's tower step every turn hid Alfil's Slam; any boss's step after the focus
  hid a Dice Block's landing). And a boss's cast on a computer plays on his own figure beside the board, as a lone boss's does: the tower draws
  its figures itself (TowerBar.tsx `Figure`), which looped the idle only, so no cast in place (`playInPlace`, PowerParts.tsx `Cast` on a
  computer) ever played on a shared floor ("he didnt do the slam"); a run names its boss (`who`) and his figure alone plays it, its cues'
  sounds too (`inPlaceRun`). **Every tower boss, every step (Dec 10):** app `tower-boss-screens.test.ts` runs each boss of `towerPool()`'s
  ultimate battle on floors of two (beside Big Boy, either order) and three (a Dice Block rolled every turn it may be), and at every step
  checks the screens against each boss alone: the moments and own screens, the caster, his board through each moment (and that nobody's
  answer takes it from him), the jolt. Checks: app `alfil.test.ts` ("which moment plays where": a floor of two), `tower-boss-screens.test.ts`,
  `e2e/battle-tower-shared.spec.ts` ("a floor of Alfil and Big Boy": the banner, the shake, the pieces on their squares as the banner shows, the
  pieces flying, a computer's figure casting).
- **The split bar as an accordion (Eric, Nov 21:** "maybe it's like 75% for the one that's active ... if you want to see what that boss
  is ... you just tap on theirs and then it expands their container"): `TowerBar.tsx`, `tower.css`. Each boss's card is the lone bar's own
  markup (figure or portrait, his figure drawn from his live look as the lone bar's is: Moo's Full Moon gold, Nov 22, name, LVL, meters, the status, his bar prop: Grex's candles, Hollow's bulbs, Timber's workshop, Dash's
  tally, Don Dough's timers, Babur's pump), laid out once at the open width; each part (`.tw-part`) is a window (`.tw-window`, overflow
  hidden) onto its card's left side. The open part (`.tw-part-open`, `aria-expanded`: the boss to move, or one tapped open until the turn
  changes or it's tapped again) takes `OPEN_SHARE` (75%) of the room inside the outlines, the folded ones the rest; the windows slide
  300 ms (flex-grow; reduced motion: instant). A folded boss's words (a phone's) are drawn over the bar beside his window, toward the open
  part (`.tw-say`), never cut by it; his part doesn't open for them. The bar's height never changes (95 px a phone), so the board never
  moves; a phone's lone bar is 99 px, so a lone floor's board sits 4 px lower there, as on main (its size and its gap under the bar the same).
  **A computer's bar is taller (Eric, Nov 21: "Shouldn't we be making the boss thing bigger? ... the bigger boss bar"):** 89 px, the split
  bar (61 on main) and a lone floor's alike (its padding the card's plus the outline), the 28 px the floor's title line had; the board
  keeps main's size and a floor of several's place at every window (a lone floor's board is now there too, 10 px lower than main's). What's
  in it grows: his face in one 84 x 74 box for every boss (fit whole), his name, LVL and meters at 1.2, the status 13 px, Hollow's bulbs and
  Grex's candles at 1.5 (3x pixels, never wider than the room); Timber's workshop, Tick's tally and Don Dough's timers (not in the
  tower's pool yet) and Babur's pump (by his figure, or a taller bar of its own) keep their size. Short computer windows (under 600 px)
  keep 61 px. Eric's named exception to "nothing shifts": this bar's parts. Checks: `e2e/battle-tower-shared.spec.ts` ("the split
  bar as an accordion", on a computer also the floor's title over the Moves box, nothing between the bar and the board, both bars 89 px and the board in one
  place; "a shared floor's moments": the board main's size and place and no scroll at 1280 × 800, 1366 × 768, 1440 × 900, 1600 × 900, 1880 × 1025; `@perf` "the split bar's slide on a slow phone"). [2026-11-21-tower-accordion-bar.md](../decisions/2026-11-21-tower-accordion-bar.md).
  On phones every boss's name is whole beside "60 moves left" (Dec 23): `BarName` makes it smaller, down to 11 px, and a name still cut
  there (Boingo's on a small phone, `name-long`) puts "left" on a second row. Check: `namesWhole` in the same spec.
- **One primary for the powers that add pieces (Eric, Nov 20: "Only one is active during the battle tower").** `BATTLE_TOWER.addsPieces`:
  Babur's balloons, Puddles' grown pieces, Timber's workshop drops, Don Dough's rising dough, Sawyer's split pawn, Bramble's bubbles. On a floor of several,
  only the first of them in turn order keeps it; the runner marks the others' powers `noAdd` as the floor starts (`towerNoAdd`, beside
  `towerNoUlt`; solo and the party's room agree; a restore keeps it). Puddles off the primary: his Watering still comes, every seed that
  would grow a piece coming up as nothing. On screen: Babur's pump stays in his part (a computer's beside his figure), empty, greyed,
  tagged OFF ("Balloons: off on this floor"); Puddles' seed meter's label says no pieces grow. Checks: `several-bosses.test.ts` ("one
  primary for the powers that add pieces") and `e2e/battle-tower-shared.spec.ts` ("a shared floor of Puddles and Babur").
  [2026-11-20-tower-primary-boss.md](../decisions/2026-11-20-tower-primary-boss.md).

- **The bosses' banter (Dec 21, [2026-12-21-boss-banter.md](../decisions/2026-12-21-boss-banter.md)):** on a floor of several one boss says a line to another, who answers
  (`characters/tower-banter.ts`; when and which: app `tower-banter.ts`, run by TowerBar; pace: core `TOWER_BANTER_PACE`). Only on your turn, nobody talking, clock to
  spare; a power beginning takes it off (`castOn`); none on the tutorial's scripted floor. Beside the board words are over every figure (`.tw-side-fig` is never a layer of its own) and lifted clear of the other bosses' heads (`liftOver`, speech-place.ts). The clerk's lines
  (`CLERK_LINES`) are Town.tsx's: Start, down from a floor, your first visit. Checks: `tower-banter-pace.test.ts`, `e2e/battle-tower-shared.spec.ts`.

### For PR 10 (the app)

- A 409 on finish means "read the run again", never an error: it carries `run` and `best`. A retry of the result whose answer was
  lost gets that answer again.
- "Leave (free)", offered from a `resting: true` answer, sends `stop` with `free: true`: if the boss is back by then (a 409 "That
  boss is back: leaving now counts as a loss."), ask again on the real terms; nothing was written (the delta review).
- A 409 with `confirm: true` from a start or finish: the run can't be played; offer a new run.
- `under` with `resting: true`: offer "Leave (free)" (the stop is free at any move); its bosses may be ones the app doesn't have.
- Two confirmed new runs at once both answer 200 and one is deleted: show the run each answer carries (every route acts on the open
  run; the fight's id guards results).
- Opening the tower on a second device while the first plays: start answers `under` with the same fight. Ask first ("This floor is
  under way on another device") before sending the counted stop for a floor with nothing to restore.
- `beaten` (and the download's `floors`) can name a boss later renamed or removed from the roster: draw unknown ids safely.

## The party (built, PR 12, Eric, Nov 20)

- **The clerk's card** (`town/TowerDesk.tsx`): in the middle of the room, above a phone's walking keys, every label and line in it
  centered (Eric, Nov 20: [2026-11-20-ui-centered.md](../decisions/2026-11-20-ui-centered.md); `e2e/battle-tower.spec.ts` measures it);
  three ways, always shown: **Solo** (Start or Continue, End run, and "Alone: floor N":
  your party copy played on by yourself), **Invite friends** (makes the party; the friends sheet, `InviteSheet` with the tower's line,
  each friend's Invite: the invite kind "tower", "invited you to climb the Battle Tower", whose Accept joins the party and opens the
  town's tower), **Open party** (makes the party; the leader's line in the town's chat, "Ann is looking for 3 more to climb the Battle
  Tower", with **Go to the tower**: `TownChat.tsx` `PartyGo`, Town.tsx `goTower`: on the street the tower's own Go in, landing by the
  clerk with his card open, the clerk riding with that walk (a walk elsewhere calls it off); in the lobby, a walk to the clerk; greyed
  elsewhere, and on the street while a boss's challenge plays). Under the three ways (the third, **Open your own party**),
  the **open parties** (Eric, Nov 20): a box of one size, three rows tall (exactly: no scroll for three), scrolling inside, each party's
  leader, "2/4" and Join (seated on the party's welcome, its words otherwise; `GET /api/tower/parties`: the party lines standing in the
  Worker instance's copy of the town's room, each party's `towerListing`: room in it, no floor under way, not a run's own members climbing
  on; made once an instance every `TOWER_PARTY.listCacheMs` and shared by its readers, `townOpenParties`; read every
  `TOWER_PARTY.listPollMs` while the card shows), "No open parties right now." when none. Only for whoever could join: a guest where
  signing in is set up gets none and "Sign in to climb with a party." (and the card stops asking); none while the town's chat is paused, as the town shows no party lines then (the delta review of #835, findings 1 and 4). The panel under them is one layout whatever you're doing (the review of #835, finding 11): the
  party's 4 seats (seat colors, ★ the leader, ✓ ready, each other member's Kick, the leader's, asked first and greyed during a floor),
  the line (the plan, or your solo climb's note; three lines high, fixed, its words written to fit: your own climb named with its floor, the
  others counted, the leader's "2 not ready yet."; `tower-plan.ts`), READY or START (asked first when the plan ends your own party climb or takes it back
  floors) and Leave party, then the solo climb (Continue or Start, End run, Alone). The party's half is greyed outside a party, the
  solo half inside one. Open your own party greyed but for its leader, full, open, during a floor, or a run's own members climbing on
  (`tower.closed`: such a party isn't opened to newcomers).
- **The party** (`squads-party.ts` kind "tower", `squads-do.ts`; routes `POST /api/tower/party`, `/api/tower/party/CODE[/ws]`): Boss
  Battle's party for `TOWER_PARTY.max` (4), one seat an account, accounts only, two or more seats to START (an admin's bots count: below). Its plan (`NetParty.tower`:
  "Your climb together goes on: floor N. Yours goes back from floor 30, and 1 more.", or "A new climb from floor 1. It ends 2 party
  climbs.") is the Durable
  Object's read of everyone's copies (`preparePartyFloor`), read again when its people change or a floor ends (3 s later while a member's
  last floor is still being written); a change of plan un-readies everyone; START reads it again and must find the plan they readied for;
  a seat whose account has been deleted holds it ("… Kick them to climb on"; not read again until a kick or a leave). Out without leaving (kicked, turned away, closed), you're told in the town or at home (`onTowerPartyOver`). Resign on a party's floor says what it costs you (match-exit.ts), and a floor you were away from too long, or were kicked from, says so back in the tower, with the life if it cost one ([party-words](../decisions/2026-12-30-tower-party-words.md)).
  Its end page then reads "You resigned", "You left floor N", no place, one way back; a floor you come back to shows its last move alone,
  never the game from the start (hooks.ts `useReplay`); a phone's Kick takes a tap in 44 x 44 px, unseen (`.dk-kick::after`; [back-in](../decisions/2026-12-31-tower-back-in.md)). Kick is refused from
  START until the room says the floor is over (`towerFloorOn`; the view's `tower.floor`); should its word never come (a room nobody
  reached, or its call lost), the party asks the room every `TOWER_PARTY.floorCheckMs` (`takeFloorCheck`, the room's `partyBattleDone`)
  and ends the floor itself once the room has closed or reached its results. The leader
  keeps the lead through the floor and 60 s after it, whoever is back first ([party-lead](../decisions/2026-12-30-party-lead.md)). The open line lapses when the party fills, starts, its leader leaves or its plan turns to
  a run's own members climbing on, and
  `TOWN_CHAT.lineMs` after it went up (`takeLapsedOpen`, the alarm; the live hub's `townRemoveParty`, only its own line); one an account,
  a new one at most every `TOWER_PARTY.openGapMs`, the leader passing the town chat's checks first (`townPartyPoster`); the line carries
  the leader's account (`from`), so muting or blocking them hides it. A party closed to the town (a run's own members climbing on) still
  seats anyone with its code (a friend's invite comes in the same way); a newcomer only turns the plan into a new climb, asked first.
- **One run, a copy each** (server `tower.ts`): a `tower_runs` row of kind 'party' for every member, the same seed and deal, `members`
  `{run, uids, alone?, party?, partyMet?}`. START: the floor's match room made (`towerPartySettings`: the party rule, ties to the engine's best, the floor's
  strength), then the floor begun on every copy in one batch (`commitPartyFloor`: a new run replaces only copies whose holders agreed; a
  run on, only while every copy is as read; each only while every item listed for the room is still held, so a carrier's start-over while
  the room is made has the START read again). The room writes each member's end to their copy (`LobbyCore.takeTowerEnds`, lobby-do's
  `towerQueue`, `writeTowerEnds`: one that fails is passed over, not waited for; a crate that keeps failing stops holding its floor up after
  `MATCH_SAVE.strictMinutes`, then the floor is written without it, logged; `partyFloorWrite`, keyed by the floor's id): the party's result for those
  still in it, a leave for those who left (free before the party's 2nd move, else a loss), a free leave for anyone who never came; a win
  raises the party best and pays a crate on `TOWER_PARTY.crateFloors` (once an account). A device can't finish or leave a party floor.
  **Its pay (Dec 4, the outside audit's finding 1):** the boss's moves are the host's alone (no checker is drawn from a party), so a party
  floor pays as a Boss Battle party does (`SOLO_PAY`, `soloPayRoom` "tower"): XP under the solo caps, coins only from the day's 30 shared with solo games (Dec 5; strip
  line "Battle Tower floors earn up to 30 coins a day."), no boss token, its levels wait. The crates stay (4 an account, once ever): Eric's call, Dec 4
  ([2026-12-04-audit-party-pay.md](../decisions/2026-12-04-audit-party-pay.md)).
- **Climbing on together:** two or more members of a run, all holding an open copy of it, nobody new: on together from the lowest floor any
  of them reached with the party (`members.party`, set only by the party's writes; a copy played on alone keeps the deal there, `partyMet`,
  copied as its first floor alone begins), the copies above it going back to it, each named in the plan and asked first (the review of
  #835, finding 1: floors won alone never carry a party, its crates or its best up). Anyone new: a new run from floor 1. **Alone:** the solo routes with `kind: "party"` (`towerApi` `kind`, `KeptFloor.kind`),
  marked `alone`, the device's word; floors won alone raise the solo best. A party floor whose room has gone without its result is let go
  free (`settleStale`, the room's `holdsTowerFloor`).
- **The floor room and the match:** the party's START walks everyone into the elevator and the floor room (`onPartyFloor`, Town.tsx), the
  others' pawns in seat colors walking in after you to their marks (`MATE_MARKS`, `mateAt`); then the room's match (`enterPartyFloor` →
  App's `joinLobby` with the party's pass and seat; `NetMatch.towerParty` for the strip, kept by the room's code across a reload:
  `keepPartyFloor`); its result (`TowerPartyResult`), then back in the floor room (won: the party's START is the way up, `TowerPartyUp`).
- Quests: a party floor is "tower" (any and win, never the boss quests). Deleting an account takes it out of the others' party
  copies, and a new run's copies are written only for accounts still there (the batch refused otherwise); the download says
  how many climbed a copy, never who. `?win=1` (Qxf7 mates) only where `TEST_SWITCHES` is on, never an admin's on the live site.
- **Solo and squad climbs, a host's climb, bots (Dec 4, [2026-12-04-tower-squad-climbs.md](../decisions/2026-12-04-tower-squad-climbs.md)):** a
  party that isn't a run's own members climbing on plays its leader's open solo climb (plan `host`: `hostFloor`; only the host's run is written, no crate;
  its fight names the others, `Fight.with`, for the shop's busy checks and their counters' roll: the review of #1316). A floor
  after `BATTLE_TOWER.soloFloors` begun with others sets `tower_runs.squad` for good; bests are worked out as read (`towerBests`: `tower_best` plus kept climbs by
  `squad`, `peak` keeping floors won through going back; party copies from before whose party began a floor after 10 were marked squad as
  the column was added: `SQUAD_BEFORE`). The lobby's SOLO sign takes a result's best only for a climb that isn't squad. The clerk's heads-up (`squadHeadsUp`; `users.tower_notice_off`) comes before others join a solo climb
  past 10. Admins' **Add a bot** (first free seat; `TOWER_PARTY.botsForAll`): `botLook`, the room's bots under those names at the floor's strength, no copy.
- Calls made: [2026-11-20-tower-party.md](../decisions/2026-11-20-tower-party.md).

## Admins' 🏆 "Win this match" (Nov 20)

- An admin's 🏆 (beside the ⚡ and 🐟) on any floor, solo or party: pressed, the next move wins the floor as a mate would, so the result,
  the floor's write and the elevator up follow (docs/areas/bosses.md, "Win this match"). A solo floor's quick win is the device's report:
  the server takes an admin's at once (`TowerEnv.admin`: `soloWinMinSeconds` holds for everyone else; TEST_SWITCHES as before). A party
  floor: the room's `winFormTrigger`, an admin's seat only; the floor is then a test game (no XP), its ends written as for real.
  [2026-11-20-admin-win-match.md](../decisions/2026-11-20-admin-win-match.md).

## Admins: jump to a floor (Nov 28)

- Settings, Testing (admins only): "Battle Tower floor", a number (1 to 99) and **Set** → `POST /api/tower/admin/floor {floor}` (server
  `setTowerFloor`; 404 unless the server's ADMIN_EMAILS). The admin's open solo run (made if none) fights that floor next: its own seed's deal
  won up to there (`runToFloor`), lives full; a floor under way: 409, nothing set. No best, unlock, crate, XP or party copy written.
  Checks: server `tower.test.ts` ("an admin's jump"), `e2e/battle-tower.spec.ts` ("an admin's Battle Tower floor in Settings").
  [2026-11-28-tower-admin-floor.md](../decisions/2026-11-28-tower-admin-floor.md).

## The audit

An independent auditor (Fable, high) checks the build three times (after PRs 6, 10 and 12): its brief is
[battle-tower-audit.md](battle-tower-audit.md). Audit 1 (after PR 6): [its report](../decisions/2026-11-19-battle-tower-audit-1.md);
findings 1-6 and the nits fixed in one PR (docs/decisions/2026-11-19-tower-audit-1-fixes.md); finding 7 (what the deal must not
take from `startSide`) fixed in PR 8 (above).

## Where the code will be

| Part | Files (planned) |
| --- | --- |
| The board layer | `packages/chess/src/board-layer.ts` (built; exported through `boss-powers.ts`); the dispatcher reads it (`limitCrowd`, `bossAllowed`, `bossStopped`, `boardAltered`) through each boss's `layer` hook: held pieces from PR 2, shields (Don Dough's gold, Chandy's shields) from PR 5, square marks (pies, toy blocks, plants, Chandy's beam and scatter, Don Dough's dough) from PR 3 |
| Several bosses on one board | built: `MatchState.bosses`, `focus`, `moved` (`packages/core/src/match.ts`); the runner's side section (`sideBosses`, `startSide`, `prepareSide`, `focusNow`); the dispatcher's `side*` functions (`boss-powers.ts`); `BATTLE_TOWER.rageScale` and `apart` (`settings.ts`) |
| The climb | built: core `tower.ts`, `BATTLE_TOWER` in `packages/core/src/settings.ts`; the runner's `towerStrength` (`settings.towerFloor`) |
| Saving | built: `packages/server/src/tower.ts` (`tower_runs`, `tower_best`, the routes' logic and `towerResponse`), routed from `api.ts`; `account-data.ts` (store `tower`) |
| The party | built: `packages/server/src/squads-party.ts` (kind "tower"), `squads-do.ts` (its START, plan, open line), `tower.ts` (the copies: `partyPlan`, `preparePartyFloor`, `commitPartyFloor`, `partyFloorWrite`), `lobby.ts` (`takeTowerEnds`), `lobby-do.ts` (`towerQueue`), `town-chat.ts` (the "party" line); app `tower-party.ts`, `town/TowerDesk.tsx`, `town/TownChat.tsx`, `screens/TowerResult.tsx` (`TowerPartyResult`) |
| The screens | built (solo): the town's tower (`town/TowerDesk.tsx`, `shops/tower-floor.ts`, `tower-floor-scene.ts`, `tower-floor-art.ts`, Town.tsx), `TowerBar.tsx`, `TowerResult.tsx`, app `tower.ts`; no screen and no home card (Eric, Nov 19: the town's clerk only) |

## Figures sharp (Dec 9)

Your pawn and its ride are drawn from their shapes in the tower's rooms, whichever way you come in (Eric's rule: docs/rules/eric.md; town-square.md,
"Figures sharp"). Guard: "your pawn and its ride drawn from their shapes…" in `e2e/battle-tower.spec.ts` (phone and a 2000 × 1090
computer window): the lobby by its door and by a refresh (its view and Close), and floor 1 back from its result.

## Its tutorial (Dec 23)

`packages/app/src/tutorial/tower/` (the kit: tutorial.md): the lobby, floor 6 scripted on the device (`facts.ts`: its seed and moves) and the seal's shop, on the real screens through their
`data-tut` marks; no run, ticket or result is ever sent. `door.ts` says it's a never-climbed account's first walk in, once `TUTORIAL.live` is on (`?towerdoor` in tests); the kit opens it, never while you're busy (tutorial.md).
A change to a mark, the Dice Block, Ginger's freeze or the clerk's card runs `tutorial-tower.test.ts` and `e2e/tutorial-tower.spec.ts`. `docs/decisions/2026-12-23-tutorial-tower.md`.

## Tests (planned)

`packages/chess/test/board-layer.test.ts` (every mark, overlaps, the lift, castling, promotion, en passant) and each boss's own test; the
families' twins (today's rule, frozen, against the layer) retired with their migrations on Nov 30 (docs/decisions/2026-11-30-migration-checks.md); the boss kit (`packages/chess/test/boss-kit.test.ts`) and `e2e/boss-smoke.spec.ts` guard every boss
moved onto the layer; `boss-kit-side.test.ts` runs the kit over every pair (on main; a PR plays 1 in 4, rotated by its number: `KIT_PAIR_SHARE`) and a sample of threes (and audit 1's seeds), `several-bosses.test.ts` the side's
rules (Chandy in every order: a mate in one brings no Dodge, your mate is a mate on a floor of several; Folio's crease line at the floor's rates), and `boss-kit-parity.test.ts` solo against online
for every boss in a pair and two threes (on main; a PR plays 1 in 4: `KIT_PAIR_SHARE`; more by hand: `KIT_PARITY_SIDES`); core `tower.test.ts` (the design's table, the deal over 300 seeds and two pools, the run's steps and lives, finding 7's start) and the runner's
side of finding 7 in `several-bosses.test.ts`; server `tower.test.ts` (the index, every route's happy path and refusals, a result once and
only for the floor started, the same result sent again, a win too soon, a free leave against a counted one, a floor whose bosses rest
since it began, a deal that doesn't parse, the best and its cap, an admin's quick win taken and a player's refused, the download and deleting; lives: a life spent and the climb
on, the third loss out, a run saved before lives, floor 99 lost, a counted leave) and
`account-data.test.ts` (Ann's climb in every store's world); `e2e/account-delete.spec.ts` (a climb on the local D1: its `e2e/areas.json`
entry, "The Battle Tower's saving"); `e2e/battle-tower.spec.ts` (the clerk, the elevator, floor 1 won, back in the room, up to floor 2's bar, a reload rejoining, a loss costing a
life (a heart greyed in the room and the strip) and the climb going on, the third loss ending the run with its floors lost,
a free leave down to the lobby, Continue after a reload, the champion's save, an admin's 🏆 winning floor 1 and riding up); the party: server `tower-party.test.ts` (copies to every member,
climbing on together only with the run's own members, someone new a new run once each agreed, a leave, the room's ends, a crate floor,
alone, deleting, the party's plan, START and open line; lives (Nov 20): a loss a life on every copy alike, a counted leave
on the leaver's alone, the fewest lives climbing on together, the third loss out, a life spent in the room never given back by going back
below it, lives spent alone coming back; since the review of #835: floors won alone never carrying a party
up, a deleted account's seat, the line's lapse, Kick during a floor, the plan's floors going back, the
town's one line an account, the clerk's list) and `tower-party-do.test.ts` (the party's Durable Object on a fake runtime: START's plan changed since READY,
the room made but the commit refused, the raid kill switch, the open line's checks and lapse; the room's writes, `writeTowerEnds`), app
`tower.test.ts` (the plan's words), and `e2e/tower-party.spec.ts` (two pages: Invite friends, the friend's Accept, READY and START, both
walking in, floor 1 won together, both copies on floor 2, one going on alone; Open your own party's line, its "Go to the tower" (no typing
opened) bringing a player to the clerk, who joins from the list of open parties; the clerk's card on both screens); app `tower.test.ts` (the restore's pure parts), `tower-floor.test.ts` (the floor room).
