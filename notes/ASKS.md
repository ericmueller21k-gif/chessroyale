# Eric's asks: every one until it's live (RULES.md, Nov 26). Newest last. States: queued / building / waiting on Eric / merged / live.

Rebuilt Dec 11 from Eric's own messages (Nov 28 to Dec 11), the Nov 28 list, STATUS.md and the merges on main. Main auto-deploys, so
merged on main = live. "Unverified" means no merged PR or record was found; it says what was checked. Small changes stay in SMALL.md.

## Open

- Dec 11 · Sharpen the core modes first (50 v 50, Squads, 1 v 1: "we're like 90% of the way there ... some polish"). START: the 50 v 50 knock-out's visuals ("just like a cheap little like knocking sound with like a gavel"); logic stays, only the look of eliminations changes. Director sends Eric a video of today's cut, then Eric directs · in progress · **CHECKED Dec 21: the knock-out is done, #1378 (Eric: "The cut is slick yea, good to go")**
- Dec 11 · Ranked 1 v 1 test ladder: on Eric's own account only (not every admin), queue 1 v 1 against the server's bots and a "Win" button, so he can climb and feel matchmaking, the end screen and the rank display; the backend marks these as tests so fair play never flags them · queued (full lane: accounts, ranked, fair play; xhigh) · **CHECKED Dec 21: done, #1376, #1387**
- Dec 11 · Rank-up moment on the end screen (League-style): after XP and coins, the rest dims, your rank emblem transitions to the new one on promotion (e.g. Gold 3 -> Gold 2), each rank's emblem its own animation; also testable at any rank (ties to the test ladder) · merged #1440 (Dec 16)
- Dec 11 · The Stranger: a third move (he appears at tower levels 10 and 20 and gets a new move at 20) · queued, not now ("I don't feel like doing that right now") · **CHECKED Dec 21: done, #1351, #1401, #1408, #1411**
- Dec 11 · Upright tablet keeps the phone layout, bigger; sideways tablet the laptop's (Eric confirmed: no action) · closed
- Nov 10 · Auto chess against people (unranked, in match history) and a landing page for it · waiting on Eric: still wanted? Never built
- Nov 11 · Landing page sound toggle · waiting on Eric: still wanted? Unverified: the reel it was for was replaced by gameplay clips (#1225)
- Nov 26 · Beta bots: "HunBot" tag, join after 15 s (50 v 50, Squads) / 30 s (ranked 1 v 1), disclosed beta banner · waiting on Eric: the 6 calls sent Nov 26 (band words, ~$7/mo Maia server, landing band, no opt-out, post-season HunBots, fair-play skip). Not built: no "HunBot" in the code · design `beta-bots-design.md`
- Nov 26 · Payments go live (Stripe) · waiting on Eric: his setup list (ERIC-SETUP.md "Still his"). Code side merged: #1136 coin screen, #1142 refunds/chargebacks, #1151 admin tab, #1153 public pages, #1160 coin pop-up; `PAYMENTS.live` still off
- Nov 27 · Big Boy says his line only after the block toss ("wait to have him say something until after he throws it") · unverified: queued in brief `tower-entrances-bigboy-line.md` (the Stranger's half shipped in #1029); no PR found for Big Boy's half · **CHECKED Dec 21: done, #1374**
- Nov 27 · Items that move in Chess Town, next batch: crown flames, parrot, tommy gun, confetti · unverified: first batch live (#1022); no PR found for the next · **CHECKED Dec 21: not done: `TOWN_ITEM_FRAMES` (settings.ts) has no crown, parrot, tommy gun or confetti; small**
- Nov 28 · Town shop inside: a board keeper selling board skins (one per rank, Gold and up, "just the color", plus a few basic), a scrollable list with a preview playing an opening, loaded only when you enter; Apple-style display tables; more keepers later (God King items, seasonal) · queued · the building is live (#1165); brief `town-shop-build.md` · **CHECKED Dec 21: done, #1379, #1381, #1386, #1461**
- Nov 28 · Nameplates in your rank's colors in a game ("I don't even see my name") · idea, later (Eric: usage). Mockup first
- Nov 28 · God King chromas, one per rank, more later · idea, later
- Nov 28 · Boss dungeons (win against minions, then the boss) · idea, "way down the road"; no work · **CHECKED Dec 21: overtaken by the Holiday Dungeon (built, admins only)**
- Nov 28 · Star Rider with some weapons: they sink into the star · noted only (Eric: "You don't need to do anything with it now")
- Nov 28 · "the interaction chat between the bosses" (did it get more lines?) · unverified: only the power tips exchange (#917) found · **CHECKED Dec 21: not done: the lines exist and nothing shows them (`tower-banter.ts` is imported only by its test); half a day**
- Dec 2 · Languages ("we haven't added languages yet ... start with the few main languages") · IN PROGRESS Dec 18 (core + es, pt-BR, fr, de, ru helpers; brief notes/briefs/languages.md). Dec 17: Eric agrees to wait until the text settles; standing rule set: every language fits the English box (#1446) · **CHECKED Dec 21: done, #1515, #1528, #1529, #1530, #1531, #1537, #1539**
- Dec 3 · Chat reports judged by a model: a cheap model flags lines, a stronger one decides, mutes by count (1 day, 30, 90, 180, indefinite), Discord + admin log · waiting on Eric: the API key as a Worker secret ("I'll make it later"). The report itself is live (#1220)
- Dec 3 · Battle Tower and the Hidden Boss's games played and recorded on the server, with better pay · queued, parked by Eric Dec 10: "for now until we have real players and a proven game, keep it on the device"
- Dec 3 · Tower prizes · waiting on Eric: "5 tower prizes I'll need another look"
- Dec 4 · Swap every stock emoji for our own ("We don't use any default emojis in our actual game") · queued: inventory started Dec 4; stock emoji still in the code (e.g. 🏆 solo.ts, 🤖 SquadsParts.tsx, 🐞💡💬 Problems.tsx). Chat and the tower menu done (#1228, #1349) · **CHECKED Dec 21: done, #1364, #1434; chat-emoji.test.ts guards it**
- Dec 4 · Phone dims while waiting for bots (keep the screen awake in queues and matches) · queued Dec 4 (screen wake lock); not built · **CHECKED Dec 21: done, #1363, #1434**
- Dec 4 · Audit: per screen, its containers listed, and none moves as the game goes on, at every key size ("things should not be shifting around") · queued Dec 4; no report found. The Squads clock line fix itself is live (#1240) · **CHECKED Dec 21: done, #1366, #1372, #1375**
- Dec 6 · The Battle Tower's sign changes text size as you walk; draw it on the banner so it scales with the building · unverified: noted Dec 6 as a follow-up; the 3D town (#1333) may have fixed it · **CHECKED Dec 21: done, fixed by #1333, measured in #1374**
- Dec 10 · Tower shop "clearly not random": the same 3 items after selling and buying back 8 times · unverified: no record or fix found · **CHECKED Dec 21: done, #1361 (more items from the start)**
- Dec 10 · Tower result: "Victory" and "Floor cleared" look off-center · unverified: #1349 reworked the tickets part only · **CHECKED Dec 21: done, fixed by #1349, measured at 8 sizes in #1374**
- Dec 10 · Another tower boss; the penguin clerk as the strongest challenger · ideas, set aside by Eric
- Dec 10 · The Stranger's Gravity Well line · waiting on Eric: the line in the game is a placeholder (#1351) · **CHECKED Dec 21: three lines of ours are in the game (stranger-lines.ts), marked placeholders until Eric keeps or changes them**
- Dec 10 · Tower floors with several bosses · waiting on Eric: should their figures react to every move, capture and check like a lone boss, or idle between casts? Unlock more tower items early? · **CHECKED Dec 21: the item half is answered by #1361; the figures' half still waits on Eric**
- Dec 11 · Delete branch `claude/geometry-tolerances` · waiting on Eric (GitHub's Branches page; our session can't) · **CHECKED Dec 21: still there Dec 21**

- Dec 13 · The Hidden Boss's child grows slower: 2 more of his moves per size (everyPlies 4 → 6) · #1398, CI · **CHECKED Dec 21: done, #1398, #1428**
- Dec 13 · Every boss moment has several lines (ults and powers 4+, others 3+), a standing rule · #1399, CI; a no-repeat follow-up after · **CHECKED Dec 21: done, #1399, #1509**
- Dec 13 · The Hidden Boss phase 2 hearts drain live (top to bottom while it's your move; gone at empty, mid-turn) · queued (brief `recluse-heart-drain.md`, Opus high, after Cyclone) · **CHECKED Dec 21: done, #1404**
- Dec 13 · A measuring stick for the Hidden Boss: a row per fight (challengers' ratings, how far they got, who won), an admin view, to tune his strength · queued (brief `recluse-stats.md`, Opus xhigh, full lane) · **CHECKED Dec 21: done, #1414**
- Dec 13 · The God King's Last Stand card the width of the end screen's other boxes, every size; a standing rule · building (Haiku, `end-card-width.md`) · **CHECKED Dec 21: done, #1402**
- Dec 13 · Shop & crates over the town on a computer hides the side menu and chat (#1384's backdrop) · building (Haiku, `shop-bg-sides.md`) · **CHECKED Dec 21: done, #1403, #1423**
- Dec 13 · Weekly Cup page redo for a computer (LATER, Eric: "add this to a small list for later... we just need to note it"): no scroll, use the width; a much bigger STARTS IN countdown; prizes drawn as piles of cash; the rules as a tall column on the right, up against the chat; the rest of the width the cup itself. Check the phone too ("I don't know how it looks"). Mockup first · DONE Dec 14: #1424 (431f9408)
- Dec 13 · Birdie's Train too often and too strong: less often (every 5th → 7th), sometimes an empty line, never a piece that can't get off the line (Eric's pinned queen) · queued (brief `birdie-train-softer.md`, Opus xhigh) · **CHECKED Dec 21: done, #1409**
- Dec 13 · A hard black shadow under the Stranger as he walks in from the tower's elevator; no boss may draw that layer anywhere · queued (brief `stranger-black-shadow.md`, Opus high) · **CHECKED Dec 21: done, #1406**
- Dec 21 · Ten chromas for every champion, crate color odds · building (`champion-chromas.md`) · **CHECKED Dec 21: PR #1604 open**
- Dec 21 · Two more chromas: one at 2% and a super rare 1% with several colors, odds taken from the top end · Royal and Stained Glass (`chromas-two-more.md`)
- Dec 21 · A chroma's two colors are "primary" and "secondary", tap to swap, whatever side you play · in the chromas PR, then the tab, the shop and the locker
- Dec 21 · Send him the Baboon's and the Goose's mockups when they come; both on 5.6 · when each starts
- Dec 21 · The shop's Champions tab: all on display with their names, a move now and then, tap one for a preview with his abilities, "Loading champions", "Show odds" · queued after the chromas (`champion-tab.md`)
- Dec 21 · One button buys a random champion in a random color; one you have in that color rolls again ("Maybe we'll open it up later") · queued after the tab (`champion-shop.md`, full lane)
- Dec 21 · Opening a champion: a big hollow pawn lifted off its base like a serving dish's lid, cool light, then he moves and makes his noise · queued (`champion-reveal.md`)
- Dec 21 · Champions: Storm Wizard (testers, #1600), the Ninja (testers, #1601), the Baboon, the Goose (`champions-3.md`, `-4.md`) · in progress
- Dec 21 · The Bunny, a normal-looking bunny who throws colored eggs from his basket; white or black fur, the chroma is the accent · queued (`champions-5.md`)
- Dec 21 · An anime heroine, chess themed, with a queen's-crown wand; "if you're confident, just run with it" · queued as Reina, a pawn that promoted (`champions-6.md`); three looks to him first
- Dec 21 · The God Queen, the God King as a woman ("we can basically just turn him into a female") · queued before Reina (`champions-7.md`)
- Dec 21 · Holiday Dungeon: a second extra life, four deep presents moved; Holly stays at 1200 · queued after #1602 (`dungeon-easier.md`)
- Dec 21 · Every helper on 5.6 at high · #1603 · **CHECKED Dec 21: done, merged**

## Waiting on Eric

- Gravity Well line (Dec 10): the Stranger's words when he casts it.
- Tower, several bosses (Dec 10): figures react to every move or idle between casts; unlock more items early or not.
- Tower prizes (Dec 3): he said he'd take another look.
- Chat moderation key (Dec 3): the API key as a Worker secret, so reports can be judged without a person.
- Payments and his setup (since Nov 26; list as of Dec 4): Stripe for the LLC (details, payout bank, descriptor, Stripe Tax), a live
  $1.99 buy and refund on his phone, the Cloudflare Access bypass for /terms /privacy /refunds /prices /contact and the Stripe webhook,
  the business bank account, the support@ mailbox, the Cloudflare billing alert, PO box and Google Voice then the DMCA agent update.
- Branch delete (Dec 11): `claude/geometry-tolerances`.
- Beta bots (Nov 26): the 6 calls above. Unverified since Nov 26; re-check the design before asking.
- Still wanted? (asked Nov 26, no answer found): auto chess against people; the landing sound toggle.
- Older, unverified since mid-November (re-check against main before asking; most look overtaken): boss select size on a computer
  (Nov 12; boss select redone in #1239), Boingo room revisions (Nov 12), the Settings look (Nov 25; much moved to the Handbook in #1118),
  where the lossless music masters live (Nov 16; a music archive went to him Dec 1), burst cheat detection (Nov 11; likely covered by
  HunChess AntiCheat #1139, #1190).

## Live since Nov 22 (for reference)

- Nov 22 · Chub & Chirp Turf, holds 32/36/40 · #1024, #1025
- Nov 26 · Chandy Dodge on checkmate + art · #973, #982; Dodge +0.5 s to react (Dec 3) · #1201
- Nov 26 · Birdie room: longer arms, ~50 birds · #974
- Nov 26 · Chub & Chirp + Puddles ult waits at most 3 times · #972
- Nov 26 · Puddles' watering regrows the piece · #983, #999
- Nov 26-27 · Dash Time Scramble + "Hang on" rounds 1-2, its nits · #975, #986, #996; lying-down clock tap · #980
- Nov 26 · Audit of two weeks of asks · done (notes/asks-audit-2026-11-26.md)
- Nov 9-29 · 50 v 50 and Squads ranks (last place never gains) · #993, #1102, #1111, #1116, #1252 (on), screens #1258, #1263, #1274
- Nov 9-Dec 5 · Riders: only from boss crates, 2% rider tile, tease, the boss ride's own colors (all five) · #1277 (#997 closed as replaced); epic landing · #1285
- Nov 12 · Rare items: gold/diamond frames, tap to preview · #995
- Nov 13 · Hidden Boss's three forms in match history · #990
- Nov 25-27 · 1 v 1 rank emblems, Ranks pop-up with rough Elo · #988
- Nov 26 · Battle Tower: easy first floors · #991
- Nov 10 · Banana Suit as the Mythic Crate's prize · #998
- Nov 26 · OK to merge #978 · merged
- Nov 27 · The Stranger: art, rules, swords, ult, storm, polish (knock-back, elevator entrance), choir theme · #992, #1000, #1002, #1006, #1009, #1023, #1029, #1031
- Nov 27 · Stranger's farewell in the tower · #1079; never beside another floor's bosses · #1112
- Nov 27 · Crates: barber-pole twist, Welcome Crate, smoother opening · #1012, #1014
- Nov 27 · "Chub & Chirp wins" · #1021
- Nov 27 · Moving items in town (tube, candy cane) · #1022
- Nov 27 · Don Dough fixes · #1026; empty timer slots no outline (the "rectangular placeholders", Nov 28) · #1033
- Nov 27 · Ranked at the town tables · #1027
- Nov 27 · Back to the tower lands at the clerk; the tower its own load · #1028; return point kept for the tower only · #1344
- Nov 28 · Admin: jump to any tower floor in Settings · #1030
- Nov 28 · Tower parties: bots, friends up to floor 10, squad climbs after, heads-up, best solo/squad on the profile · #1242
- Nov 28 · Menu sounds half as loud · #1034; then our own menu sounds · #1149
- Nov 28 · Town load without lag; the town rebuilt in phases · #1036, #1038-#1075; then the 3D world engine and every room on it (Dec 7-9) · #1333, #1342, #1344, #1347 (incl. load bar, statue close-up, camera, 25-bot preview, lights)
- Nov 28 · Stranger crash on his 2nd ult · #1044
- Nov 28 · Power banners: one look, then the old look back with centered fit, every device, lines said once · #1047, #1076, #1257
- Nov 28 · Ledger check failing unseen; backfill run with Eric's OK · #1046
- Nov 28 · Stranger ult: pieces knocked back, then blasted, more ripples · #1029
- Nov 28 · Vote rounds: pawns pop up on their side · #1054; straight lines in every mode · #1062; mid-game votes · #1186
- Nov 28 · Hollow's ride: dark smoke instead of the bulb · #1055
- Nov 28 · Every boss: strike, defeat collapse, nervous look · #1057
- Nov 28 · Battle Tower plays its own music · #1052; the Hidden Boss's childhood room its own song (Dec 6) · #1308
- Nov 28 · Boss result fills a tall computer window · #1056
- Nov 28 · "X games played today", online count hidden, gold and bold; home centered on a computer · #1064, #1070
- Nov 29 · Every player count hidden; "Expanding search" · #1071
- Nov 29 · Stranger's burns spare his own pieces · #1084
- Nov 29 · Music: a boss's theme loads on challenge; the town fetches its own · #1082
- Nov 29 · Maia raid checker; boss and tower results guard · #1087, #1088; tablets check like computers (Nov 30) · #1092
- Nov 29 · Discord alerts · ALERT_WEBHOOK set Nov 30
- Nov 30 · Town snow, heavier · #1089, #1098
- Nov 30 · Inventory tap instant · #1113
- Nov 30 · Legal and privacy pages (standard choices, HunChess LLC) · #1114, #1115
- Dec 1 · The HunChess Handbook (FAQ + legal, Chess first, ™), plain copy, Back to top (fixed on iPhone Dec 5) · #1118, #1123, #1125, #1128, #1265
- Dec 1 · Our own chess pieces (sheet 5) · #1119
- Dec 1-3 · Every sound ours, no Colosseum cheer, the credit line on the landing, the Stranger's theme with our voices, choir +5 dB · #1122, #1229, #1236
- Dec 1 · MIDI for every theme (proof the music is ours) · on branch claude/trailer-v2 (fb9cbfb27), music tooling, not game code
- Dec 1-2 · HunChess AntiCheat: 1 v 1 detection, top players, opening theory, every PvP mode, silent pool, real-scale sims · #1120, #1126, #1127, #1131, #1137, #1139, #1157, #1190, #1200
- Dec 2 · Rank Protection: points back after a ban, new accounts move your rank less · #1143
- Dec 2 · Guests limited; email choices at sign-up · #1130; landing guest way quiet and counted · #1225
- Dec 2 · Moo's moon and land on the same frame · #1132
- Dec 2 · Boss crate opens like the others; still beat before the slingshot · #1133, #1150
- Dec 2 · Show unowned hides crates · #1144; crate room page · #1148; crates tab on purple · #1299; same background on a crate's page · #1314
- Dec 2 · Mercenary hidden · #1141
- Dec 2 · Coin shop: big pop-up, Best value, one bottom line; serious moments plain · #1136, #1160, #1180; keys for coins · #1218
- Dec 2 · Refunds, item returns, chargebacks by email · #1142
- Dec 2 · Closed accounts (Eric OK'd the simple solution) · #1154, #1159; no Canada/Quebec extras · #1159
- Dec 2 · No image menu on right-click · #1161
- Dec 2 · Draw offered to a bot gets an answer · #1166
- Dec 2 · Ride sounds (eight, then the last five incl. the grasshopper) · #1164, #1280; God King Last Stand warning W4 · #1163
- Dec 2 · Shop building on Colosseum Row (street lamp moved) · #1165
- Dec 2 · Layout: six sizes, board sizing rule, tablets, results board, splash logo half the window, key sizes rule · #1170, #1172, #1174, #1176, #1167, #1179, #1237; tablet sideways = laptop layout (Dec 8) · #1332
- Dec 2 · Timed-out move: safe, never a top engine move · #1183
- Dec 3 · Weekly Cup (Events, pop-up, countdown to the second) · #1187, #1202, #1217, #1328
- Dec 3 · Streamer mode · #1205
- Dec 3 · Battle and town speed (move clock, vote screen, town) · #1212, #1213, #1214, #1291, #1296 (static-dot minimap)
- Dec 3 · Name and chat filter, report what they typed · #1211, #1222, #1220
- Dec 3 · Landing overhaul (clips, logo bigger, one way in) · #1225
- Dec 3 · App icon two-tone, 20% bigger · #1227, #1230
- Dec 3 · Boss select: green ribbon, difficulty centered; bosses centered, no shadows · #1233, #1239
- Dec 3 · Guests read the real chat; our own emoji in chat · #1228
- Dec 3 · Day streak on home (key, day-7 crate) · #1221
- Dec 4 · Stranger never freezes then takes your piece (pawns OK) · #1241
- Dec 4 · Squads clock line holds still · #1240
- Dec 4 · Neon audit findings (tower party pay, accounts, server reads, engine) · #1243-#1247
- Dec 5 · Pawn at 3/4 of each boss's head-to-feet; every boss fits every key size · #1262; result and small-phone fixes · #1272, #1304, #1306
- Dec 5 · Offline games: up to 30 coins a day with an (i) · #1255
- Dec 5 · Chandy stops locking on once whole, no jump · #1253
- Dec 5 · Merge on the PR's own green · #1264
- Dec 5 · Purity looks (sparkle 80-89.9%, blemish under 25%, switch) · #1269
- Dec 5 · Auto chess: pawn sells for 0, piece counter, bench numbers, smaller PLANNING; damage particles · #1266, #1270
- Dec 5 · Alfil fuses once a battle; two Slams and two Tusks then grayed (Dec 8) · #1268, #1338
- Dec 5-8 · Tower shop with the seal: tickets (30-40 a floor, 100 to start, wiped each climb), items, sell for half, Crystal Ball 10, Extra Time 5 min, sounds, ticket piles, layout · #1271, #1276, #1282, #1283, #1316, #1318, #1319, #1320, #1327, #1330, #1335
- Dec 5 · Country flag after your name in 1 v 1 · #1290
- Dec 6 · Dice Block (God King's menu, rook face, boss moves, shared reaction lines, "tap your king"); lands flat, casts as the boss does, Freeze sound and line, one held, faster spin, its sound · #1305, #1309, #1349
- Dec 6 · Each boss's own crate everywhere; "Open this crate?" restyled; Mythic second strip fixed · #1297, #1298
- Dec 6 · Profile Back is a real back step · #1293, #1216
- Dec 6 · Exclamation in the coins pill · #1310
- Dec 6 · Signed-in /town link works · #1289
- Dec 6 · Hidden Boss: bigger board on a phone, half the lines, players box, slow moves fixed, strength ~2,650 · #1313, #1312, #1324, #1322; his talk with his kid self in Eric's words (Dec 10) · #1354
- Dec 6 · No line under the God King · #1308
- Dec 7 · Second Stand off in the tower · #1326
- Dec 7-8 · Tower beside the board: turntable, no disc, title and hearts, God King whole, Moves box 2x · #1329, #1337
- Dec 8 · Tower counters open on a tap; staff walls · #1341
- Dec 8 · Walkthrough before Daily Quests · #1340
- Dec 9 · Challenge loading card · #1343
- Dec 10 · Every boss's powers on a shared tower floor as in his own fight; tickets result layout; quests card; menu without icons; no card line · #1349
- Dec 10 · Two and three bosses play weaker · #1350
- Dec 10 · The Stranger every tenth floor + Gravity Well, Eric's sounds · #1351

## Dropped by Eric

- Nov 26 · Trailer v2 edits: "the trailer's out of date anyway. As long as we keep the songs"
- Nov 28 · Rank piece sets: "we don't need to do the artwork for now. Our usage is ridiculous already"
- Nov 28 · A border on board skins: "That border isn't really working well, so we can do away with that"
- Dec 1 · The long copyright/likeness page: "we can just remove that for now" (one line and an email instead)
- Dec 2 · Phone sideways mode: "the phone doesn't get turned on its side for now"
- Dec 2 · A 14-day restore for closed accounts: "We don't need to do the 14-day thing right now"
- Dec 2 · Canada/Quebec contact extras before launch: "they can send a request for us to do that after the game's live"
- Dec 6 · Guard and Calm tower items: "nah. Let's pass on those"

- Dec 12: an inflatable tube-man rook wobbling by the shop door (Eric: "Not important to do at the moment, but just an idea"). Later.
- Dec 14: Item market/trading (Eric then: "we realistically do need a way for players to cash out big ticket items"; the design covers a cash-out phase 2 and how to do it safely), simplest version, ready behind a switch before launch. Eric leans to a market (a town building +
  desktop side tab; list items at your price; one-time email check to list) over friend trades. Needs design + mockups first
  (he hasn't decided the UI): brief notes/briefs/market-design.md (Opus xhigh, research + design, no code). After recluse-stats;
  build later in the week once he picks from the mockups.
- Dec 14, later: Eric: "Let's shelf this stuff for now" (the market and cash-out; brief market-design.md kept, off the queue).
  New ask: "find a clever way to get players a reason to purchase items, knowing all the value isn't instantly gone, and knowing
  we take no gain from a reselling." Director proposed (chat, 00:20): a trade-in floor (any bought item back for a share of its
  coins, any time), numbered limited editions (#37 of 500, retired for good), items that grow with use (a win counter, looks
  that level up). Eric then (00:30): he meant players selling off-site for money with us not involved: brief
  notes/briefs/friend-trades.md (parked until he says go). **CHECKED Dec 21: built, #1438, #1439, #1448, off (`TRADES.enabled` false).**
- Dec 14: Item trackers (Eric: "huge brain idea"): count pawns/knights/etc. captured; Transcendent items and riders get a small chance
  of one; the shop sells trackers to put on an item you own. Brief notes/briefs/item-trackers.md (design + mockups first). **CHECKED Dec 21: done as Scoresheets, #1441 to #1445, off (`TRACKERS.enabled` false).**
- Dec 14: Boingo (the Clown) second ultimate: an arcade-style stacking tower on the board (freeze, pieces off, blue lit rows, tap to
  stop, shrinking and faster, results by height). Brief notes/briefs/boingo-stack.md. Queue: after birdie-train-softer. **CHECKED Dec 21: done, #1413, #1435.**
- Dec 21 · A free random champion capsule in the new account's welcome, non-tradeable, at the top of the Champions tab · in progress (champion-capsule.md)
- Dec 21 · The God Queen redrawn: beautiful, slender, elegant · in progress (three new looks for Eric to pick from)
- Dec 21 · Every champion his own animations, sounds, lines and board effects, inside the shared timings, sizes and line lengths · in progress (champion-fx.md, storm-wizard-2.md)
- Dec 21 · A layout checker for every screen size, for several days, with its own file on GitHub · running (layout-watch.md; claude/layout-audit)
- Dec 21 · Five finders and a checker: speed, redraws, unused code (town and 3D engine, the board, 50 v 50, Squads, anti-cheat) · held until five helpers finish (improve-hunt.md)
