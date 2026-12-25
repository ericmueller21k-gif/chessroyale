# The layout watch's tools

They open the game in our test browser at each screen size, take pictures and measure what they see. They change nothing in the game.

## Setting up

1. Make a checkout of what you want to look at (main, or a branch at its sha), away from this one. Run `npm install` there if it has no `node_modules`.
2. From this branch: `sh layout/tools/setup.sh <checkout>`. It copies every tool into the checkout's `scripts/screen-stills/`. Never commit them there.
3. In the checkout: `TOWN_DOUBLED=1 npm run build`. **Wait until the command itself has ended** (3 to 5 minutes). A run started before that looks at the old build.

## Running one

In the checkout:

```sh
export PW_CHROME=/opt/pw-browsers/chromium E2E_PREBUILT=1
E2E_PORT=9251 STILLS_OUT=<a folder> npx playwright test -c scripts/screen-stills/playwright.config.ts watch-options --workers 2 --trace off > <a log> 2>&1
```

- Playwright starts and stops the local server itself. Give every run its own `E2E_PORT`, about 10 apart, and start them about 8 seconds apart: started together they clash. "Address already in use" in the log means you need another one.
- Always name a tool, as `watch-options` above. Without a name every file is read, and one made for newer code (`watch-lines` needs #1618) stops them all.
- Three browsers at once is about what the container can take. Long runs go in the background, with the log in a file.
- `STILLS_SIZES=phone-390x844,laptop-1366x768` picks sizes, and `STILLS_THEME=dark` is dark mode. The size names are in `nine.ts`.
- `STILLS_720=1` and `STILLS_SHORT=1` add short windows. `STILLS_AT=1024x768,1200x768` uses those computer windows instead of the nine sizes. An `m` at the end makes it a phone: `STILLS_AT=440x786m,1886x959`.
- The other settings are at the top of each file.

## Which one to use

| To look at | Tool |
| --- | --- |
| Any page or test page (`packages/app/src/scenes.ts`), at any window | `watch-pages` (`WATCH_PAGES`, `WATCH_AT`; `WATCH_SIGNIN=1` for the sign-in page) |
| The options window over each end page | `watch-options` |
| The shop, its pop-ups and the crate page; the 50 v 50 with the widest names and points | `watch-shoppops` |
| Every main screen at the nine sizes, played for real, and one sheet per screen from its pictures | `watch-layout`, `watch-sheet.mjs` |
| Whether the shop cards' price buttons are centered, at nine window widths | `watch-card38` |
| The Holiday Dungeon: its screens, the pages over it, the way in and out, resizes, "Leave the dungeon?" | `watch-dungeon` (`WATCH_PARTS`) |
| Back and the back gesture out of the dungeon, coming in from the town | `watch-dgtown` |
| No event coming: the Weekly Cup's window and the Events page | `watch-noevents` |
| The locker; the shop's Champions tab; a champion being opened; one being bought | `watch-locker`, `watch-champtab`, `watch-champopen`, `watch-champbuy` |
| A champion's Strike, Play move and Last Stand | `watch-champion`, `watch-stand`; a champion's words in every mode: `watch-silly` (`WATCH_CHAMPION`) |
| The locker's previews and delete questions, signed in with friends and chat | `watch-lockerpops` |
| Every window the buttons on home, Friends, your profile and Settings open | `watch-windows` (`WATCH_PAGES`) |
| The welcome walkthrough; windows opened while scrolled; Daily Quests, the Weekly Cup and Edit name & icon | `watch-walk`, `watch-across`, `watch-quests` |
| The main pages, for known-good pictures; the same resized while open | `watch-good` (`WATCH_PAGES`, `WATCH_TOP=1` for the top only, `WATCH_FROM=1920x1080`) |
| Signed in: a crate to its prize, a friend's profile, the options over a live boss battle and a 50 v 50 | `watch-signed` (`WATCH_CASES=crate,people,boss,fifty`) |
| Tablet across: board squares, the town and the dungeon tapped; pages scrolled | `watch-taps` (`WATCH_CASES=board,town,dungeon,scroll`) |
| The shop's cards at any window width; home's Chess Town button with both pictures; the town when the window changes | `watch-shopcards`, `watch-banner`, `watch-turn` |
| A raid's boss bar | `watch-bar` |
| Battle Tower floors and the bosses' talk (`WATCH_SHARP=1` keeps the phone's own sharpness, to see a letter's edge) | `watch-tower`, `watch-lines`, `watch-clerk` |
| The queue pages; the 50 v 50 from start to end | `watch-queue`, `watch-play` |
| Whether a change moved the board: run on main and on the branch, then compare the `gaps-*.json` files | `watch-gaps` |
| "Reconnecting…" | `watch-link` |
| Any test page left open while the window changes, against opening it fresh | `watch-resize` (`WATCH_PAGES`, `WATCH_STEPS`), then `resize-report.py` |
| The matches left open while the window changes | `watch-rematch`, then `good.py check <its folder> 4 <a watch-matches folder>` |
| Whether anything slides on a queue as the seats fill | `watch-count` |
| The ladder with 240 players, the best player's line with long names, the ban page | `watch-ends` (`WATCH_CASES`, `WATCH_NAMES`) |
| Any scene or page at any window size: words cut, covered, on top of each other or past the edge | `watch-widths` (`WATCH_PLACES`, `WATCH_WINDOWS`), then `widths-report.py <folder>` |
| A short summary of what `watch-pages` found | `pages-report.py <folder>` |
| Your own pawn in the town, a building and the maze, on main against a branch | `watch-pawn` on both (`PAWN_LOOKS`, `PAWN_PARTS`), then `pawn-report.py <main> <branch>` |
| The shop's Champions tab, its windows, the Last Stand and the top tabs | `watch-champshop`, then `champshop-report.py <folder>`; resized while open, and the Locker's tabs: `watch-champresize` |
| One of each pop-up that shares the shop's window | `watch-pops` (`POPS`), then `pops-report.py <folder> [<main's folder>]` |
| Two boards at once in the maze | `watch-twoboards` (`TB_PARTS`) |
| Two boards: strikes, a Last Stand on each board, the page resized | `watch-twostand` (`TS_PARTS`, `TS_WHO`), then `twoboards-report.py <folder>` (it reads both tools' folders) |
| The town, its pages, buildings, the maze and a maze fight while a tablet is turned or a window crosses 1024 px | `watch-towncross` (`CROSS`, `CROSS_WAY`), then `towncross-report.py <folder>` |
| The ladder with each of its tabs open | `watch-laddertabs` |
| The ladder's records, Squads' count and "Open this crate?" | `watch-small4` |
| A champion's drawn pixels in the dock, frame by frame: over the clock, the turn line, past the window | `watch-figure` (`WATCH_CHAMPION="god-queen,god-king"`) |
| A champion in the Hidden Boss's fight, and worn in the Locker | `watch-hiddenfight` (`WATCH_CHAMPION`, `WATCH_NAME`) |
| The Welcome Champion Capsule: the notice, its card, window, odds and opening, with 0, 48 and 96 px of bars | `watch-capsule` |
| The Last Stand's line with the longest words, his menu's size, whether anything slides, and the minion's words in its attack, in a normal fight and on two boards | `watch-standline` (`SL_PARTS`, `SL_RANKS`), then `standline-report.py <folder>`, or `standline-words.py <folder>` for one row per line with what is cut |
| The forfeit question and the kept fight's card over the dungeon | `watch-forfeit` (`FF_MOVES`) |
| A guest who reloads in the middle of a turn: the count of picks, and the chat's words when chat is off | `watch-back` |
| The Handbook, at each line that has some words in it, and whether they pass their box; `HB_WORDS` picks the words | `watch-handbook` |
| Any of these with the maintenance banner up | `WATCH_BANNER=1` |
| Every champion's effects in the shop's preview, and the opening's strike on phones | `watch-champfx` (`FX_WHO`, `FX_PART=open`), then `champfx-report.py <folder>` |
| The Hidden Boss's lines in his bubble | `watch-hiddenfight` with `HF_LINES=1` (his longest, pictures) or `HF_LINES=all` (which are cut) |
| A champion's Play move on each of two boards | `watch-twostand` (`TS_PARTS=play0,play1`) |
| "This screen didn't load" on the town's and the Colosseum's pages | `watch-notice` |
| Two questions over the maze: the kept fight's card, the forfeit question and "Leave the dungeon?" | `watch-twoquestions` |
| Squads: its votes, a Relay turn, cheat lines, options, the resign question, being knocked out, the Mercenary shop and match, the final and its results | `watch-squads`, then `shots-report.py <folder>` (`SQ_PARTS=votes,relay,shop,final`; `SQ_CLOCK=8,0,3,0` for Mercenary in sudden death) |
| Auto Chess, the Weekly Cup, the claw machine, picking a boss, the Welcome Crate, Santa's arrival, a 1 v 1 watched from a town table, the Hidden Boss's rooms | `watch-more`, then `shots-report.py <folder>` (`MO_PARTS=auto,cup,claw,boss,crate,santa,table,hidden`) |
| A line you choose in a boss's bubble or the God King's: its rows, its letters' size, past the window or not | `watch-say` (`SAY_BOSS=gingerbread`, `SAY_LINES="one\|two"`, `SAY_WHO=king`) |
| A town bot's "Loading the bot…" card, held up, with a black and a white pawn | `watch-botcard` |
| The trade page, natural and with the longest names in every card | `watch-trade` |
| The shop's four tabs: contrast and boxes, against main | `watch-shoptabs`, then `shoptabs-report.py <folder> [<main's folder>]`. It misreads words on a gradient (1.0 to 1), so look at the picture |
| A minion's fight left before a move, with every boss's name in the question, then "Resign?" | `watch-leaveminion` |
| The question to leave a maze fight, a minion's or the pair's: held open, tapped, and what follows | `watch-leaverace` (`LR_WHO=tinsel,cocoa`, `LR_HOLD=0,16000`) |
| Going back over "Forfeit your game in progress?" in the tower's lobby | `watch-towerback` |
| The maze with solo games paused, and the pair left, picked up again and won | `watch-pairrest` (`PR_PARTS=rest,leave,pair`, best one at a time). It may say the forfeit question was "not asked": that's the test address, which can start before the account has loaded |
| Another game started with the pair kept, by the tower's clerk | `watch-pairforfeit` (`PF_WAY=tower`) |
| How easy the players' names in the list are to read | `watch-names` (`NA_PARTS=raid,party,fifty`, `WATCH_SIZES=900x700,1099x700` for other windows). A low number on a row called "jump" is only the row fading in |
| The review's line under a result, with long lines put in | `watch-reviewline` (`RL_SCENES=raid` has one; not every result does. `RL_LINES`) |
| A held item's card in a trade's locker, with every name | `watch-held` |
| The question to leave a ranked 1 v 1, left open from the vote on, between two players | `watch-duelleave` (`DL_FROM=side,gear`). `side` skips the sizes with no side menu in a match |
| The line beside the clocks in a 1 v 1, the names and ranks in the two strips, and what of them is cut | `watch-duelpill` (`PL_LADDER=500,5000` gives the two a rank with points; `WATCH_SIZES="1280x600"` for other windows) |
| A price that changed while the shop was open, in every buy window | `watch-price` |
| Names in Auto Chess, from 2 letters to 16 wide ones | `watch-acname` |
| A black pawn everywhere it's drawn, and its light edge in dark | `watch-darkpawn` (`DP_PARTS=pages,auto,moves,cut,ride`). On a ride the pawn isn't measured, only pictured |
| A 50 v 50 lost for real: the cut, why, and watching after it | `watch-cut`, then `shots-report.py` |
| A tower party's first floor in windows near 1100 px, with whichever boss is drawn (Babur is `tiger`) | `watch-babur` with `--repeat-each 40` |
| Boss battles round the width where two columns become three | `watch-columns` (`CO_WAYS=alone,bots,online,party,hidden`, `CO_WINDOWS="1100x700,1312x800"`, `CO_BOSS`), then `columns-report.py <folder>`. An online raid knocks you out if you never move, so give it few windows at a time |
| Coming back into an online game: the page while it waits, and any move when the game arrives | `watch-wait` (`WW_MODE=crowd,raid,squads,duel,ac,tower`, `WW_WAYS=0,2500,home,size,turn,end,gone,dead`, `WW_VOTE=1` for a 1 v 1 left in its vote; `WW_MODE=cut` with `WW_ON=stageBreak`, `WW_MODE=power`, `WW_TURNED=1`), then `wait-report.py <folder>`. `end` fails for Squads, and Auto Chess wants `0` or `2500` alone: after `home` it has left its game |
| Whether the page for coming back into a game shows in the middle of a running one | `watch-midwait` (`MW_MODE=squads,crowd,raid`, `MW_START=pairs` with `MW_RELOAD=0`, `MW_ROUNDS=1` to load again in round 2) |
| Settings, your profile's buttons and the Crates tab, to see small findings again | `watch-again` |
| Home while your Squads party is in line, for the leader and a friend | `watch-partyline` |
| Every boss's shop in Chess Town: the room, the Shopkeeper's card, his crate, buying it | `watch-bossshops` (`BS_HOMES`, `BS_N`) |
| What a tap on the Shopkeeper does as you walk in | `watch-keepertap` (`KT_HOMES`, `KT_FRESH=1`) |
| Every boss on a battle's end page, what of him, his attack and his longest line is past the screen or on the words, and your pawn's height beside his | `watch-endbosses` (`EB_SCENE`, `EB_BOSSES`) |
| The chat of a 1 v 1, a town table, the 50 v 50 or a raid, resting, typing, with the emoji and at full width; what a finger on each button touches | `watch-chatrow` (`CR_PART`, `CR_CHAT=on,off`), then `chatrow-report.py <folder> [main's]`; a tower party of two to four: `watch-towerpeople` (`TP_PART=chatrow`, `TP_N`) |
| The figures' sizes on every boss's phone end pages against main, and what moves as the quests come late | `watch-endfig` (`EF_PAGES`, `EF_BOSSES`, `EF_LATE`), then `endfig-report.py <folder> <main's folder>` |
| Boingo's claw played through, every stage | `watch-clawplay` (`CL_ONLY=clown`: one boss's tokens only, scrollbars drawn, a wheel tried) |
| Two real players with 16-letter names: profile, request, report, challenge, party, block, global chat | `watch-people` (`PE_PARTS`, `PE_NAMES`), then `shots-report.py <folder>` |
| A game in play that something interrupts: the phone turned, the connection cut, the app away a minute | `watch-interrupt` (`IN_MODE`, `IN_WAYS`, `IN_DROP=1`, `IN_SEE`), then `shots-report.py` |
| Struck down in an online raid, and every page after it | `watch-raidout` (`RO_TURNS`, `RO_BOSS`) |
| A battle's Chat tab, its quick lines and emoji with real fingers: each one's tap, the swipe, the typing row, closed again | `watch-quicklines` (`QL_IN=raid,tower`) |
| The Squads end page's place beside the gear, in its longest words | `watch-squadsplace` (`SP_TEXT`) |
| Does the players' list come up whole, at a match's start and after a reload | `watch-listopen` (`LO_IN=tower,crowd`, `LO_N`) |
| Every item's preview from every crate's "What's inside", tapped open and closed | `watch-cratepeek` (`CP_CRATES`, `CP_PICS=1`) |
| What moves on a real win's end page, the server's answers held | `watch-realmoves` (`RV_LATE=0,3000`) |
| Pages whose code or stylesheet loads late: every box and style against main, in two orders, and with the files held | `watch-lazy` (`LZ_PART=walk,order,trade,slow`), then `lazy-report.py <folder> <main's folder>` |
| Your champion in a battle's first pictures, frame by frame, his file held or not | `watch-firstchamp` (`FC_MODES=solo,reload,raid,tower,tutboss,tuttower,boards`, `FC_HOLD=2500`) |
| A shop's lowered view on a phone, with real fingers: the walk, a drag, the zooms, the chat off or moved, the claw, short windows; frames after their paint | `watch-shoplow` (`SL_HOMES`, `SL_ADMIN=1` for the admins' homes, `SL_QUICK=1` with `SL_WINDOWS=360x400`) |
| What the town's chat covers in a shop, as you walk in, at the counter and outside | `watch-shopcover` (`SC_HOMES`, `SC_OUT=1`) |
| Resigned, then loaded again before the server answers: does the board you left show | `watch-resignback` (`RB_MODE`, `RB_WAY`, `RB_HOLD`) |
| A shop person's name tag while they talk and after, every frame | `watch-keepertag` (`KG_HOMES=tower,moo,zebra`) |
| The global chat and Settings' chat switch while your account loads | `watch-chatwait` (`CW_HOLD` ms, `CW_PAGES`) |
| A real message typed and sent in a lobby and in the 50 v 50's line | `watch-realchat` (`RC_PART`, `RC_N`) |
| Whether a 1 v 1 left without resigning can be found again | `watch-duelhome` (`DH_WAY=card,front,resign,leave,over,away,link`, `DH_N`; prints the server's first words and the account kept) |
| A 50 v 50 miss's words under the reveal | `watch-missline` (`MI_N=3`) |
| The end pages with their fullest rewards | `rich-scenes.py <checkout>` before the build (it changes the test pages there: never commit that), then `watch-richends` (`RE_ONLY`, `RE_PLAIN`), then `richends-report.py <folder>` |
| The same in a real boss battle that finishes two quests | `watch-realend` (`RL_QUESTS`, `RL_BOSS`). It prints what sticks out of the reward card and where the buttons end |
| Every line a champion and a boss can say, and some typed out for real | `watch-steady` (`ST_PAIRS=bunny:sawyer`, `ST_TYPE="one\|two"`), then `steady-report.py <folder> [<main's folder>]`. On phones the champion's box lies over "No moves yet." on main too |
| A computer's side menu during a match: each item's question | `watch-sidematch` (`SM_IN=boss,crowd`), then `shots-report.py` |
| Which names in the players' list are cut before and after a pick | `watch-picked` (`PN_PARTS=raid,party,fifty`) |
| Inside a boss's house in the town, as you come in and five seconds later | `watch-house` (`HO_IDS="tiger=Babur's Circus"`) |
| What a boss's figure draws over the words in his bar as he acts | `watch-acts` (`AC_BOSS`, `AC_MOVES`) |
| Bosses' names in the tower's shared bar | `watch-tower` with `WATCH_NAMES="Boingo the Clown\|Big Boy"` |
| Hollow's Lights Out, every frame: what moves, his words, the meter | `watch-lightsout` with `LO_WHERE=solo,raid,people,tower,shared`; it also lists the words his box covers, and what the row under the board says (`words`) |
| The "SQUAD FINAL" card's names, real ones and long ones | `watch-sqfinal` |
| Squads once your squad is through or out, while others still play | `watch-sqthrough` (`TH_START=relay,pairs`) with `--repeat-each 6`; `TH_ONLY=small-phone-360x640` opens it at that size, `TH_FINAL=1` goes on to the final |
| "Pick with …" above the Squads board, short and long names | `watch-sqpick` |
| Squads' admins' "Next round (test)" button against the board's number and the column | `watch-sqnext` (`SN_START=relay,pairs`) |
| Squads' final: the teammates' name tags on each other | `watch-sqtags` (`ST_SECONDS=100`) |
| Your rank's badge against the pawn's crown in the 1 v 1's search | `watch-badge` (`STILLS_SHORT=1` for the two shorter phones) |
| Battle Tower with one to three items held; a touch computer's pages | `watch-toweritem` (`TI_N=0,1,2,3`, `TI_FLOOR`, `TI_TOUCH=1`) |
| A boss's words while he leaps onto the board, frame by frame | `watch-leapwords` (`LW=boss:power,...`) |
| Auto Chess against a person: the start page's states and a whole two-player game | `watch-acstart` |
| The tutorials: a part from its first step to its last card; the list and its links; home's link beside wide rides | `watch-tutorial` (`TUT_PART=crowd`, `TUT_SIZES`, `TUT_AT`, `TUT_SLOW=1` for real speed, `TUT_LINES=2` to stop after two lines), `watch-tutlist`, `watch-tuthome` |
| The narrator's box in a tutorial: every move it makes, and what it lies on | `watch-tutorial` (`TUT_PART=tower`, `STILLS_AT=1366x768,1886x959` for any window), then `boxmoves-report.py <folder> [part]` (jumps, and time over the glow), `box-under.py <folder> [part]` (what it covers), `box-newcover.py <main's folder> <the branch's folders>` (what it covers that main doesn't); `box-same.py <main's folder> <branch's folder> <size id>` (steps where it stands elsewhere than on main). `TUT_LONGLINES=packages/app/src/godKing.ts,…` makes every spoken line of those files its longest one |
| One tap in a tutorial, frame by frame | `watch-boxfilm` (`BF_STEPS="part:step:tapped step:line"`), then `boxfilm-sheet.py <film folder> <picture>`; `boxfilm-light.py <film folder>...` says whether the page blinks |
| How long nobody talks before each step of a tutorial | `box-waits.py <before's watch-tutorial folder> <after's folder> [least ms]` |
| A tutorial while the window changes size at every step, and one step with the change at a set time | `watch-tutsize` (`TUT_PART`, `TS_PAIRS=tablet,small,laptop,phone`), then `tutsize-report.py <its folder> <a watch-tutorial folder>`; `watch-tutshrink` (`TS_TAP=1` or `TS_BACK=1`) |
| A picture of single tutorial steps right after a change of size | `watch-tutone` (`TO_STEPS="boss:careful:desktop:small-window"`: part, step, from, to) |
| The tutorials' automatic start, on home and in the tower | `watch-tutstart` (`TS_PARTS=home,tower`), then `tutstart-flash.py <its folder> tower` for a flash between two blacks |
| The tutorials' list while a match is on | `watch-tutmatch` (`TM_FROM=settings`) |
| "Skip this tutorial?" and the cards after it over a part's opening; where the Welcome Crate's box opens | `watch-tutskip` (`TK_PARTS=skip,done,crate`) |
| The champions' reactions and gestures: what a bubble covers, his size, what moves | `watch-reacts` (`RE_MODES=solo,raid,tower,party,minion,boards`, `RE_WHO`, `RE_REAL=cheer:ahead` for real play), then `reacts-report.py <folder>` |
| The bonus crate that opens itself, every frame of both openings | `watch-bonus` (`BO_CASES=names,etched,ride,rides,tall`, and `alonelong,alonetall,aloneworst,aloneplain` for one card with no bonus), then `bonus-report.py <folder>` |
| Rows of every line with "likely" or "bonus" on the crate pages and in the Shop's windows, against main | `watch-likely`, then `likely-report.py <folder> <main's folder>` |
| Every buy window: fit, odds' neighbors, scroll | `watch-buyodds` (`OD_PARTS=crates,champion,coins,forge`), then `buyodds-report.py <folder> [<main's folder>]` |
| The 50 v 50's place column with set points and streaks ("T1", "T34", a place beside a fire); "Out at move"; the Crates tab's order; the reward card's button | `watch-ties` (`FH_PARTS=ties,result,crates,reward`), then `ties-report.py <folder> [-v]` |
| The numbers over the board in a computer's 50 v 50: the px to the clock with the widest a game can show | `watch-cfrow` (`STILLS_AT=1100x700,1200x768,1280x720`) |
| The same row at every computer window in one page, with the widest numbers | `watch-cfsweep` (`CF_SHOTS=1100x700,…`), then `cfsweep-report.py <folder>` |
| Battle Tower's items (one to three, alone and in a party) at every computer window | `watch-itemsweep` (`IS_WHERE=solo,party`, `IS_N=1,2,3`), then `itemsweep-report.py <folder> <main's folder>` |
| Home's card: name, rank and mode at their longest, every window height in between, all rides under the Tutorial button, the Events words | `watch-homecard` (`HC_PARTS=words,sweep,rides,events,queue`, `STILLS_AT=360x740,375x760`), then `homecard-report.py <folder> [<main's folder>]` |
| What a boss's words cover in his own bar | `watch-sayover` (`SO_BOSSES="gardener,hollow"`) |
| Hollow's line beside "Your move." after a wrong move into the dark | `watch-darknote` (`DN_PARTS=solo,raid`; `WATCH_BANNER=1` for the maintenance banner) |
| A boss's one-row words and their tail in a bar with a count; the 50 v 50 list's points | `watch-tail` (`TL_PARTS=bar,list`, `TL_BOSSES`); in the tower's shared bar, `WATCH_TAIL=1` on `watch-tower.spec` |
| Squads' final: the name tags with picks put in one at a time | `watch-sqtagset` |
| The names on Squads' reveal, every frame; the 50 v 50's names with several moves to one square | `watch-revealtags` (`RT_PARTS=reveal,ghosts`) |
| A won tower floor's result page, with the tickets' wider box and without | `watch-towerwon` |
| A boss battle's end, every frame from the winning move to the result page | `watch-bossend` (`BE_BOSSES=hollow,gardener`) |
| The Welcome Chest: its page, the opening and the locker's filter; its walk with an outfit on | `watch-chest` (`CH_PARTS=page,open,locker`), `watch-chestfit` |
| The names on the board's top row in the 50 v 50 and in raids, every frame | `watch-toprow` (`TR_PARTS=fifty,raid`, `TR_WINDOW=1023x790`), with `--repeat-each 2` |
| Babur's bar in a raid with people or with bots, window by window | `watch-baburbar` (`BB_MODE=bots`, `BB_BOSS`, `BB_SIZES`) |
| Squads' three first-time tips as the big board jumps | `watch-tips` |
| Inviting a friend to Auto Chess, both sides, every step and answer | `watch-acinvite` |
| Which words Hollow's box covers in Lights Out, the row with what to find (its size, cut or not), and the meter's gap at 100% | `watch-askline`, with `--repeat-each 3` |
| Everything else in a match (menus, votes, reveals) | `watch-matches` |
| Signing up, signing in, the emailed code, Get back in, picking a username, the password and email cards, the birthday, with the longest entries, every error line and the keyboard open | `watch-signup` (`SU_PARTS=forms,claim,pick,account,band`), then `signup-report.py <folder> [size]` (what moves between two stops, what is cut or off the window, the shortest address that pushes something) |
| How far the front page scrolls at 12 sizes, on two builds | `watch-landfit` |
| The side menu's place on home, in a 1 v 1 and on its result | `watch-menuplace` (`MP_WINDOWS=1886x959,1536x730`) |
| Small letters, cut words, things past an edge or on other words, on every picture a tool takes | `PROBE=1` with any tool here, then `probe-report.py <folder> [size] [kinds]` |
| Every etching's name in the row on a crate's prize, at every window width | `watch-etchrow` (`ER_WIDTHS=320,360`) |
| A boss battle with bots from start to result, and how long the champion's words cover each row of the players' list | `watch-raidline`, then `raidline-report.py <folder>` |
| The Mercenary shop while the window changes size, and the round's card after "Hide" | `watch-mercmove` |
| The room around each quest's reward | `watch-questxp` |
| The Battle Tower's shop | `watch-towershop` |
| The Battle Tower's shop during a climb, every item | `watch-shopclimb` |
| Three real players climbing the tower together | `watch-towerpeople`; `TP_PART=leave` for how long the invite lobby shows before a floor, and players leaving |
| The champion's words in a boss battle with three real players, every frame, and what they cover | `watch-champbox` (`CB_MORE="&rounds=99"`: nobody struck; `CB_MOVES`), then `champbox-report.py <folder> [short]` |
| Layout fixes 14's small ones: tokens a row, the profile's buttons, the weekly's XP, Back from the inventory | `watch-smallsix` |
| Play again to the next queue, every frame (50 v 50, party, Squads; slow, refused, offline) | `watch-playagain` (`PA_PART`) |
| The page loaded again in the middle of a 50 v 50 or a raid, every frame | `watch-backin` (`BI_MODE`) |
| The Squads party's card coming back, every frame (link, reload, home; slow, closed, offline) | `watch-partycard` (`PC_SLOW`) |
| Whether the Squads party's card fits | `watch-partyfit` |
| A draw offered, declined and offered again in a 1 v 1; every greeting in its tile | `watch-drawoffer` (`DO_TILES=1`: the tiles only) |
| The chat field's hint at eleven phone widths | `watch-hints` (`HI_MODE`) |
| A boss battle's end page when a friend left, or stayed and then went home | `watch-endalone` (`EA_PART=gone` or `stay`); the tower: `watch-towerpeople` (`TP_PART=winalone` or `wintwo`) |
| A public raid's end page (about 6 minutes) | `watch-raidend` |
| The champion's words over the open Chat, typing and pickers, every frame after its paint | `watch-champbox` (`CB_CHAT=1`), `watch-towerpeople` (`TP_PART=saychat`), `watch-roomin` (`RI_SAY=1`) |
| The Hidden Boss's room into his battle | `watch-roomin` |
| Two real players in a 50 v 50 on opposite teams, or three in a raid | `watch-crowdpeople` (`CP_MODE=crowd\|raid`, `CP_MIN=32`, `CP_LEAVE=1`). A 50 v 50 takes 11 to 17 minutes |
| Three real players into a tower floor, every frame: all there, one slow, gone, offline, leaving | `watch-floorin` (`FI_PART`; `FI_NAMES`, `FI_GONE`, `FI_AT`, `FI_WAY=down`) |
| Messages of 80 letters in every match chat, and what moves | `watch-wraps` (`WR_PART`) |
| The end page of a party's floor | `watch-partyend` (needs layout fixes 15's scene `tower-party`) |
| Two real players in one Squads party, from home and back | `watch-squadspeople`; `SP_PLAY=worst` for a quick knock-out, `SP_SKIP=45` to reach the final (45 s a round, no rewards). Without them a match takes over 18 minutes |
| Two real players in a 1 v 1, a second game and home | `watch-duelpeople` |
| The names beside the clocks in a 1 v 1, in the vote and in play | `watch-duelnames` (`DN_PICK=Blitz`) |
| Pages that flash up between two others | `watch-flash.ts`, used by the two walks above: every frame, which page is up and for how long, with a film of the short ones |
| Three players in the test address's boss lobby | `watch-raidpeople` (`RP_BOSS`, `RP_MOVES`, `RP_TURNS`, `RP_LAST=h`) |
| The gap between the rating and the number after it in the players' list | `watch-elofire` (`EF_TURNS=5`) |
| Sign-up in every language: rows with under a tenth to spare, and a phone's keyboard that lies over the page | `watch-signspare` (`SL_LANGS=en,de`). Its ruler reads the gray words in a box about 14% too wide: look at the picture |
| Every card with a text box and both kinds of phone keyboard, each field tapped first and while it's open; the longest email in Settings | `watch-keyroom`. At 320 × 568 a window that gets shorter counts as lying on its side, so the "Turn your phone upright" page covers it (main has that too) |

`watch-gaps`'s 1 v 1 often fails at the end, because it waits for the end page. Its `gaps-duel.json` and pictures of the play are saved before that and are good.

## Known-good pictures

- `python3 layout/tools/good.py check <folder>` compares a `watch-good` run with `layout/good/` and lists what moved. In a dark run, Settings always shows the Light and Dark buttons trading places.
  Friends' rows change from run to run, so "Invite" buttons that moved mean nothing.
- `good.py check <folder> 4 <another folder>` compares two runs, for example dark with light.
- `good.py save <folder> <screens> [sizes]` keeps pictures as known good. Look at each one at full size first.

## Recording a finding

- `python3 layout/tools/circle.py <picture> layout/found/<number>-<size>.webp x,y,w,h` draws the red box and saves the picture.
- `python3 layout/tools/report.py <folder>` lists what the numbers flag. Look at the picture before you believe a number: "spill" on the XP count (`es-earned-num`) is only its line height.
- Before calling something new on a branch, run the same tool on main.
- Pull before each push. More than one session pushes to this branch.
