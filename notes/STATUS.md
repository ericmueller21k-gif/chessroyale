# Status: newest entry first

**New entries go right under "Newest first" below.** Older than Dec 26: `STATUS-archive.md` (search it, don't read it whole). When this file
passes about 400 lines, move everything older than a week to the top of the archive.

## Where things stand (Dec 29, 16:00Z)

- **Main** 9484bd02 = #1899 game lettering (Archivo everywhere, LIVE ~23:03Z; own full run 2,308 passed, 1 retry = the crate odds page's browser freeze) + #1901 (the bots' program's last heartbeat lands last; it caused #1899's `unit (2)` failure) + #1900 (checklist: bots stay on, docs) + #1896 practice players' new accounts (a675d496, live ~18:36Z; the program restarts itself once its games end, then retires the 200 old accounts) + #1898 (signup.spec's
  second username, a test only). Main's full run on 6d9ca8f4: 2,308 passed, 0 failed, 0 retries. a675d496: 2,308 passed, 0 failed, 0 retries.
- **Bots' switch DONE ~18:49Z, checked:** 200 old accounts retired, 200 new ones signed in and playing, 97 other accounts untouched, no errors.
- **Before opening:** put a private name list in D1 meta `residents:names` (Eric's OK first), THEN raise `RESIDENTS.roster` in a PR (ops.md says how many names).
- **Eric said YES to the three guard test fixes (Dec 30, ~01:50Z)**: launch-flags (bots stay on), knocked-out card, chat-off test. Town chat itself stays ON. PR from the director's branch.
- **Main's runs:** 9484bd02: 2,309 passed, 0 failed, 0 retries. 899f9922: 2,308 passed, 0 failed, 0 retries. b73f7fa8: 2,307 passed, 1 retry = (2) above.
- **Open PRs:** #1846 opening day (draft, never merged without Eric's go that day); #1679 wide columns (parked, Eric said no).
- **Helpers:** lettering session_01JuCWRrWWC9BFZauxun14qF done. **Screen fitting: Eric said YES (Dec 30, ~01:40Z).** Building: session_01JuCWRvhCES6zHsthTgyUCq, `claude/fit-screens`, `briefs/fit-screens-build.md` (full lane: a fresh reviewer after it). Proof's helper done. **Admin sweep (Eric, Dec 30):** `claude/admin-sweep`, `briefs/admin-sweep.md`, session_01JuCWRs5aXXhBJduHcN7DZA. Both slots used. Watch: languages-guard's Weekly Cup page can be measured before the account's answer
  (home's chat box "turn on chat" missing in one language): its ready check needs that wait; the file is a guard, so the fix needs Eric's OK if it ever fails in CI.
- **Walking Eric through the opening setup, ONE step per message** (`notes/ERIC-SETUP.md`, end). Done: public pages, Stripe activated. Now: Stripe's public details.
- **NO limit on helpers until about Jan 1, 02:05Z** (Eric, Dec 30), then two at once again; Opus 5.6 at high.
- **To do after these:** raids' "cut" pop-up if Eric likes the 50 v 50 one; Bramble opened to players when Eric says.

## Newest first

- **Dec 31, 17:18Z. 50 v 50, helper B's first list (claude/crowd-oddities 8cf94fb4; pictures stills/crowd-razor-b):** six bugs fixed: the "Why was I cut?" card was taken away while being read; a reload replayed the whole game on your own clock (8.5 s at move 45, now 0.5 s); a reload in a reveal showed an empty board; after a reload the page forgot the votes' picks (wrong cut countdown, wrong end page), "by checkmate", and where a restarted 1 v 1 began. I said yes to: plainer words for the one-device line, the missed-turn line, "left the match" for someone removed, the time bank's tooltip; the Russian cut headline at 360; names on the tags down to 7 px before "…"; the red shadow in light mode. Drawing first for Eric: bigger pawns on the cut's screen on computers (K). FOR ERIC: "to 15v15" when 27 stay because of ties (C). Needs a whole run and an independent review (protocol.ts, lobby.ts).

- **Dec 31, 17:15Z. Clean-up, first batch:** section 4 reviewed by helper 3: MERGE, nothing wrong (its own comparison of all 18 tokens identical). PLAN: when #1981 is merged and helper 4's review of section 3 is in, restart my branch from main and combine lean-10-tools (whole), lean-4-items (whole) and lean-3-bosses' 5b3cd396 + 3193618b into one PR with `full-e2e`. Section 10 needs no more review than my own search (whole files that nothing names).

- **Dec 31, 17:12Z. Clean-up, section 3 (bosses as figures) reported: take TWO commits after helper 4's review.** From claude/lean-3-bosses, in order: 5b3cd396 (Don Dough's shop copy gone, +14/-1393) and 3193618b (the Hidden Boss's child's unused poses, +32/-181). Leave f8e27397, 7930d2fe, 56fad425. By its report: same drawings, unit tests pass, e2e at the two still sizes 6 of 7 (the seventh, zebra-home:112 at 1366x768, fails on main too: look into that). Now helper 3 reviews section 4 and helper 4 reviews section 3. To ask Eric another day: Don Dough's finished "goldBrag" animation that nothing plays.

- **Dec 31, 16:51Z. Clean-up, section 4 (champions, items, crates) reported: take it whole after helper 3's review.** claude/lean-4-items dd2c2b357: the crate tokens' coin, glint and painter written once in tokens/coin.ts in place of 15 copies (+71/-704, 19 files, the main file 12 KB smaller). By its report: 104 of 104 token frames the same pixel for pixel, unit tests of app, core and server pass; e2e not run yet. No other big dead chunk. For later: any edit to components/item-paint.tsx makes every ride's stamp stale (run scripts/measure-rides.ts); section 7 must leave `.boss-crate-seal`.

- **Dec 31, 16:51Z. Clean-up, section 10 (tests and tools) reported: TAKE IT after helper 9's review.** claude/lean-10-tools 90ec5a3e2: 16 whole files out (1,301 lines and about 4.4 MB: root public/engine, two old picture folders, three picture scripts that no longer run). By its report: clean install, build and the whole unit suite pass without them. I searched: nothing names them. Left alone: 327 pictures in docs/ that no document names (120 MB), near-repeat tests, `preview:cutscene` broken on main (its script looks for the Hidden Boss in a menu that no longer lists him), two scripts importing `png` from bake-sidekicks.ts.

- **Dec 31, 16:44Z. Clean-up, section 5 (the match) reported:** claude/lean-5-match b10dc975d, +20/-68, no big dead chunk. Worth taking at most: 0287622a5 (FriendsPanel, 34 lines, imported by nothing), 71f74feed (quests box's unused "day" mode, 33 lines), b10dc975d (doc phrase); never the whole branch (it carries four small edits and their undo). By its report: typecheck and unit tests of app, server and core clean, no e2e, and no open-everything check on the two chunks. Decide when all ten are in. It reviews section 6 next, when I send the branch. Off settings (kingOnBoard etc.) stay.

- **Dec 31, 16:38Z. RUSH, Eric's first real words after playing it (~16:25Z to 16:31Z, with IMG_1227):** "Where are the champion cards? and also the games too fast should be like first to 100"; "Change clock to 10 min"; "I feel like the bar fills too fast and if possible can slow down all the movement of the units a hair like 20% slower without breaking anything". → #1981 (ff40dff93, my branch; two runs each failed on a test that still had the old clock or the old 21 points, both fixed; the champion card test measured a card still pressed, fixed): target 100, 10 minutes, `RUSH.pace` 80, bar 85/85/130, behind 1, `champs.on` true. Merge on green, then he reloads /rush. (The cut-off right side in his picture was his own cropping.)
  Next: the pieces helper (session_01JuCWRubRBunu5WGhdy3a5Z; its last sha 4fa6cb5f3, #1979 stays a draft) merges that and retunes the computer WITH champions for tappers at 1.2 to 6 s: a new player isn't buried in the first minute (Eric was down 4 to 20 after a minute), slow beginner 50%+ on easy, 25%+ on normal, 4 to 7 minutes.

- **Dec 31, 16:22Z. 50 v 50 razor sharp.** Eric (~16:21Z): "send 2 helpers now new ones to play 50v50 and go through it and look for oddities and slowness, things that break, needs to be razor sharp, this mode I think will be popular". Brief `notes/briefs/crowd-razor.md`. A, speed: claude/crowd-speed session_01JuCWRtkMCAPsiF2BwRqnWc; B, oddities: claude/crowd-oddities session_01JuCWRtyTV23F2UshRkrpF3. First lists due ~18:00Z. There was no @perf test of a 50 v 50: A writes one.
  Eric (~16:23Z): "one of these workers deliberately goes in blind, and does nothing other than report its findings to the agent that knows the current state" → a third, fresh session, the blind player: session_01JuCWRsGGi1VjSfybznBZGE (pictures only, on stills/crowd-blind). It reads no docs, notes or code and reports to B, who sorts its finds. Never tell it how the mode works.

- **Dec 31, 16:21Z. The clean-up, a higher bar.** Eric: "That's why we have to be careful Jesus Christ" (the rooms' 2D drawing the docs called dead is live in the Tower tutorial's lobby: it stays); "Can we reverse this if it turns out they remove something important" (yes: git); "it sounds like this might be more risk than reward but we can keep it going I guess". So: I judge each section and merge ONLY big chunks proven dead by running the game (brief, Proof 6); small edits are skipped even when done. **claude/lean-8-server (c3c82f7ca) is NOT to be merged** (118 files for 79 lines); helper 8 only reviews helper 7 now. Told Eric: he hears which sections went in and which I dropped.
  Big ones under way: the street's old renderer (helper 2), Don Dough's second copy, ~1,400 lines (helper 3), unused files at the repo root ~4.4 MB (helper 10).

- **Dec 31, 15:45Z. THE CLEAN-UP (Eric's message 235, ~15:41Z: "send maybe like 10 Opus at once to go through the entire code base, section it off … remove any code that's redundant … I don't want us removing lines that actually have a purpose … start that now before the day ends").** Brief `notes/lean/brief.md`, scan `notes/lean/knip.txt`. Ten helpers, pairs check each other's branch after 19:00Z, then I join the branches (none has a PR) into two or three PRs with a full run each:
  1 claude/lean-1-rooms session_01JuCWRsw1bvP8WrYkHMDhvb · 2 claude/lean-2-street session_01JuCWRt64ZqimqYVwHDRXWb · 3 claude/lean-3-bosses session_01JuCWRs8B3J6e4pmt7AmWJs · 4 claude/lean-4-items session_01JuCWRtZkCvJdqM54CyRy2n · 5 claude/lean-5-match session_01JuCWRt6iWiKLXsVmvp4v3S · 6 claude/lean-6-front session_01JuCWRu491vjdT3jRSuxuYQ · 7 claude/lean-7-styles session_01JuCWRsTvSUvWvdydUc16GU · 8 claude/lean-8-server session_01JuCWRu7Xf4oLWGbngcjUcL · 9 claude/lean-9-rules session_01JuCWRtWP3vQTMcnf9n8hr9 · 10 claude/lean-10-tools session_01JuCWRs6fWVCZbj74Mx3Cqx
  #1980 merged (afe73b55); main clean: 2,571/0/0. #1979 still held for the tapper round.

- **Dec 31, 13:47Z.** Champions LIVE (abd4cf28, switch off; Eric told he can try /?scene=rush-champs-live). Main abd4cf28: 1 failure (boss-challenge:1490 computer) + 1 retry (bramble:167), both on the very slow shard 19 -> #1980 (806f3325, tests only). **#1979 Rush pieces (0ab036183) is green but HELD**: my blind tapper (`notes/rush/blind-taps.ts`) beats normal 52 to 83% (live 0 to 18%) and battles last about a minute. Cause: bishop 1.5 for 3 points, normal's slow hands. Agreed: bishop near 2.5, quick hands back, the meter slower at levels 1 and 2 (never under 70% of now), 21 points stay, six tappers in the sims with a test (at most 65/25/5% on easy/normal/hard). Then: my play, merge, champions' balance pass.

- **Dec 31, 12:49Z.** #1977 (boss bar test) merged 2ed48b178. **#1978, the 22 champions (switch `RUSH.champs.on` off), merged abd4cf28** (162/0/0); going live. Main 317e4851 clean: 2,559/0/0, 20 artifacts. The hunter's second list: 16 battles clean, the outer files' last leak fixed before the merge. Champions' balance (Sawyer 42%, Big Boy 56%) waits for the pieces' round. Pieces' round (claude/rush-pieces ab45fb5da and on, session_01JuCWRubRBunu5WGhdy3a5Z): new goal too, at most 1 battle in 10 with over 45 s without a point (now hard 14%, normal 16%, good players 60%); due about 13:45Z. Then: Rush 8 merges words and look, PR, balance pass, then the switch on.

- **Dec 31, 12:00Z.** #1976 merged (317e4851) and LIVE 11:11Z. Main a9dae6d0 clean; main 57e2baeda one retry (boss-bar.spec:63, Moo & Moon: measured during the entrance screen's change) -> #1977 (test only, ab3fc5614) in its run. Champions: claude/rush-champs-stage 3b3c705ba (all of the hunter's list fixed, outer files guarded, switch off); the hunter tries it again at 8 sizes; Rush 17 writes the PR body; then I open it. Sawyer 42% and Big Boy 56% wait for the balance pass after the pieces' round.

- **Dec 31, 11:00Z.** #1975 merged (57e2baeda) and LIVE 10:51Z. #1976 open (claude/rush-feel b14a57fdd: queen's turn-back look, stopped pieces under walkers, Hand's text). Bug hunter's list on the champions version sent to Rush 17 (dead cards after a quick double tap; double tap plays two; outer files cut drawings; five texts); after it: the hunter tries again, my look at 8 sizes, PR. Rush 8 rests until the pieces' round.

- **Dec 31, 10:45Z.** Pieces' round ff4cb9117 (claude/rush-pieces, green, main merged) played by the director and NOT accepted: counters for horses work, but life had been tuned upside down (passed pawn 186, queen 146, king 54; rooks never cross) because of my "cost = points" rule. Taken back. New round ordered (~3 h): life in a natural order first (queen >= 3x pawn, rook >= 2.5x, king >= 1.5x), dash and wandering back, cost and points may differ, looser win goals 35-62%, hard 45-60% against a good player, at most ~4 stopped pieces on the board. Live version stays until then.

- **Dec 31, 10:40Z.** #1974 (Ginger's feet) merged as 6ea6d158. Main 74d380df clean (2,555/0/0). #1975 (Rush: sideways phone pauses, late tap refused; claude/rush-feel 5aa6affcc) in its run.
  Clip with champions and sound SENT to Eric (rush-champions-with-sound.mp4). Champions: claude/rush-champs-stage 515931160 (main merged in, switch off), all checks passed; own champion never blocks his side (measured). Bug hunter (Rush 6) is on it now, list to come. Pieces' round goes on; its branch has 2 conflicts with main (told).

- **Dec 31, 09:52Z. RUSH'S TAP VERSION IS LIVE** (#1973 merged as a9dae6d0; 148 passed, 0 retries); Eric told, asked if the basic game is fun. #1972 merged.
  Main 456f3bf0 had two failures: the languages guard's Weekly Cup page (known; question 7's branch) and boss-bar-same:283 (Ginger's cane thump dropped her 0.8 px below her bar for 90 ms, ~2% of the time) → #1974.
  Champions: rush-champs-stage 2e022ca72 good, switch off; Rush 17 keeps two champions of a side apart (Grex dropped in on Timber), then records the clip with sound for Eric again. Then: bug hunt, 8 sizes, PR after Eric has played.

- **Dec 31, 09:40Z.** Rush tap version = **#1973** (claude/rush-feel 0753d29a3, targeted run going, watcher bwcdmuvlj); I played it at 390x844 and 1366x768: works. Main 456f3bf0: languages guard's Weekly Cup page failed twice (the chat's "Turn on chat" measured before it came): the known fault that question 7's branch fixes; re-run once when the run ends. #1972 (etched tile test) waits for `check`.
  Pieces' next round dd7f20613 is WIP (red tests): don't build from it. Accepted: a turned piece comes back by itself after about 4 s, never turned twice (queen 2 s); one number per piece (cost = points).

- **Dec 31, 09:15Z.** #1971 (canceled search) merged as 456f3bf0, live. Main 48879d79: 2,554 passed, 1 retry (shop.spec:2666 desktop): cause read, the test's own (the answer to wearing an item dropped its faked etching) → #1972. So main isn't red for an unknown cause.
  Rush tap version: claude/rush-feel 0753d29a3 (no fading, Hand 100, 5 waiting, easy think 60); Rush 8's final sha and body awaited. Pieces helper: next round on claude/rush-pieces (fair answers to knights, bishops, jesters; walls; one number per piece). First look: king's stomp of 2 squares stops 3 knights.
  Champions: rush-champs 86a8f46a2 = balance accepted (crossings +1 at level 2, +2 at level 3); Rush 17 merges it, keeps heads on the board, fixes words, new clip with sound for Eric. rush-champs-a 30a3721d8 lighter blizzard, fine.
  Told Eric: Jester/Fork do NOT stop a bunch of horses today; fair answers come in the next version.

- **Dec 31, 08:22Z.** #1968 merged (48879d797, LIVE; 2,555 passed, 0 failed, 0 flaky): board edges done in every mode; not looked at
  signed in. #1971 (claude/autochess-pair-retry 59ed7fb08, full run): a search's first ask is answered at once, so a Cancel in the first
  2.5 s is heard (1 v 1 and Auto chess; it explained main's autochess-online:168 retry). Main d78459ec: 2,545 passed, 1 failed (languages
  guard's Weekly Cup, question 7's branch fixes it; re-run going), 1 flaky (explained). Rush: all 22 champions approved, one clip of all
  sent to Eric; claude/rush-champs 1b309f2cd (all merged, balance running, Rush 12); the join on claude/rush-champs-stage (Rush 17:
  rush-champ-cards 523deeb32, rush-poses a7fe9f9d2, rush-champs), switch RUSH.champs.on false; Rush 14 making the blizzard and the dark
  lighter. Tap version waits for the pieces helper's sha (claude/rush-pieces), then claude/rush-feel's PR.

- **Dec 31, 07:58Z.** #1968 (board edges part 3) in its full run at 7f80f8e11. Main 5ff64f4f clean (2,535 passed, 0 failed, 0 flaky).
  Main d78459ec: one failure, the languages guard's Weekly Cup page (known, fixed by claude/test-retries-guards, waits for Eric's OK,
  question 7, asked again tonight), and one new retry, autochess-online:168 (Bob paired, Ann never told): helper on it, brief
  `notes/briefs/autochess-pair-retry.md`. Rush: 16 of 22 champions' clips looked at and approved (a: all seven 4b88cbeb4; b: all seven
  54c61d934; c: Chandy, Boingo); claude/rush-champs 0cfcb204c has a and b merged and waits for c and the pieces' sha for the balance.
  Champions hit back, step in the way, and each crossing at level 3 is worth 1 more in battles with champions. Tap clip sent to Eric;
  claude/rush-feel 9e29e836a has the Pieces page.

- **Dec 31, 07:28Z.** #1970 merged (d78459ec), live. Main's run for it is waiting behind 5ff64f4f's; a21665c2's was replaced. **Rush, tap version:** claude/rush-feel 647444a43 plays taps, pieces only, poses and sounds in; waits for the pieces' numbers (session_01JuCWRubRBunu5WGhdy3a5Z), the 8 sizes, the clip and the PR body, then PR. **Champions:** Big Boy, Birdie (b, bd7f34fc), Grex, Stranger (a, efa3eb9de), Chandy, Boingo (c, caf944945) done and approved; the 10-card page and the battle row on claude/rush-champ-cards 1dc703184 (page approved at 8 sizes), being wired behind a switch that stays off until I say. Asked: room around a champion so an attacker isn't hidden behind him (Rush 12 + 17). Eric gets one clip with all 22 when done.

- **Dec 31, 07:15Z.** Rush: the champion engine's first version is in (claude/rush-champs 6cb67359f, all 22 as data). Started: Rush 14 session_01JuCWRskyrPWWM5LE1uKes1 (claude/rush-champs-a), Rush 15 session_01JuCWRsBD7UEeZT4NhuoZp7 (-b), Rush 16 session_01JuCWRregZMMpjaEkXyEKKD (-c), Rush 17 session_01JuCWRw1HfB7R8nzy1r2FVg (claude/rush-champs-stage). Champions' sounds sent to Eric (claude/rush-sounds f5f4d4115).

- **Dec 31, 07:10Z.** #1969 (board edges part 2) merged as a21665c2 and live (2,510 passed, 0 flaky); main runs for 5ff64f4f and a21665c2 being read. Part 3 (#1968, session_01JuCWRtJGYbnh51WtvfvMRm) told to merge main and push once. #1970 in CI. Rush: Rush 12 session_01JuCWRvufpfyy3iBkKFXZi5 (claude/rush-champs), Rush 13 session_01JuCWRsA5thJHqEqeZ8BHfK (claude/rush-champ-cards; its drawing approved by me and sent to Eric: meter under the cards on phones, ult strip over their arrow). First set of sounds sent to Eric; champions' sounds list approved. Pieces helper also asked for: a counters table (one piece, and three of a kind; Eric's question about a bunch of knights) and trying one number per piece (cost = worth). Screen helper: a Pieces page (good against / stopped by).

- **Dec 31, 07:00Z. Rush: champions in place of cards (Eric).** Design and who builds what: notes/rush/champions.md. First Eric gets the pieces-only tap version (Rush 8 + 9), then champions: Rush 12 engine, Rush 13 screens, Rush 14 to 16 the 22 kits once the engine's first sha is in. Cards, packs, passives, upgrades and old heroes are switched off, not deleted.

- **Dec 31, 06:50Z. Rush: stopped pieces never disappear; mechanical sounds (Eric).** All his rules of tonight stand in notes/rush/briefs.md, "Eric's rules of Dec 31". New helpers: Rush 10 sounds session_01JuCWRsBmLte5Ls8kooqjqb (claude/rush-sounds), Rush 11 poses session_01JuCWRtL8QDRNRU4cPbL2oH (claude/rush-poses). He may bring a battle song himself.

- **Dec 31, 06:40Z. Rush: the hand is a key piece (Eric).** "you have to add this piece. If you don't, it runs out, and it rewinds up things that stop, like before they cross." So: tap to send, fixed cost and wind. **Every piece, the queen and rook too, can cross if nothing touches it** (Eric: "usually things are getting in their way a little bit, and so they typically die out before"); contact uses the wind up, and a hand that touches a piece, walking or stopped, winds it full again. Both Rush helpers have it.

- **Dec 31, 06:35Z. Rush: tap to send (Eric, 06:3xZ).** #1966 (first version, hold to wind) merged as 5ff64f4fd so Eric can look at the idea; admins only, hunchess.com/rush. He asked "what do you mean hold a piece to wind it up?": he wants a tap in the tray to send the piece at once and the meter to drop by its cost. Rules, computer and balance: session_01JuCWRubRBunu5WGhdy3a5Z on claude/rush-pieces (base 978d94bc2). Screen: session_01JuCWRrr8tSnTUbUmU8WfLD on claude/rush-feel (base ddeee4833), its own PR (body notes/pr-body-rush-feel.md). Then the bug hunter, my look, live, tell Eric.
- **Dec 31, 06:35Z.** #1969 = board edges part 2 (7df5ef04a) in its run, goes first. #1968 = part 3: two real failures (ranked-1v1:1663 at 320, :478 check approved to change), author holds its push until #1969 is on main, then merges main (conflicts: board.md, board-edges.spec, scenes.ts, App.tsx, scene-views.tsx). First purchase's words: session_01JuCWRv5cqvgAk2wDjEZdGc fixing two older reveal faults too.

- **Dec 31, 05:56Z**: main's full run on c7c95f275: 2,501 passed, 0 failed, **1 retried: stripe-window.spec:264 desktop, cause read, a real small fault**: the first purchase's words can be lost when an earlier payment's answer lands just as the next form closes (Coins.tsx `tell`: the second reveal replaces the first). Helper on claude/first-purchase-words. Cause known, so merging goes on.
- Rush: feel 109fad26 (approved; two last things asked: tired pieces keep their side's color, draw at 2x/1.5x on a slow phone); pieces c8b02a6e inside every goal (43 to 53%), now the computer's first piece within 3 to 5 s. Then: join them, bug hunter plays it, my look, PR.

- **Dec 31, 05:20Z**: **#1962 (board spacing part 1) MERGED and LIVE** (main c7c95f275; its own run 2,502 passed, no retries; looked at two live boss battles as a guest, no errors). Main's full run going. Parts 2 and 3 are merging main (messages sent), new shas due.

- **Dec 31, 04:59Z**: Rush's combined version = **claude/rush-screen 380341c3 (#1966; #1967 is inside it)**: full run 2,525 passed, 0 failed, 1 retried (champion-capsule.spec:20 phone: the champions' cards took over 5 s on a cold machine; main's test, SMALL.md). **Not merged: Eric wants it when it feels good.** Running on it: feel helper session_01JuCWRrr8tSnTUbUmU8WfLD (claude/rush-feel; my four "clear" points sent) and pieces helper session_01JuCWRubRBunu5WGhdy3a5Z (claude/rush-pieces).
- #1962: 943e0015c pushed (Stranger, first frame after a resize, Babur's raid at 900 x 700), full run going.

- **Dec 31, 04:02Z**: **Eric (03:42Z): "Keep testing and balancing gearhead and lmk when I can test it myself, no rush tho, wanna have it done well and feel good, not clunky."** So Rush goes live once, when it's good; #1966 and #1967 (both green) stay unmerged. The guard-test question is WITHDRAWN: home shows Rush's card only on a device that opened /rush once (`brc.rush` = "1"), so home-layout, autochess and long-play specs go back to main's text. claude/rush-next (screen's helper) = rush-hunt + rules 6fb1597d + balance 9511fd7eb + figures 3c6728c8 + packs f1f611a79 + that change; not pushed yet. Then: feel helper (briefs.md part 8, claude/rush-feel), pieces' worth (part 9, session_01JuCWRubRBunu5WGhdy3a5Z, claude/rush-pieces, running), the bug hunter once more, my own look, PR, live, tell Eric (open hunchess.com/rush once).
- #1962: both faults fixed locally, author running its specs, one push due.

- **Dec 31, 02:59Z**: **#1966 (Rush, 0374857cb) is GREEN: 2,499 passed, 0 failed, 0 flaky; it waits only for Eric's yes** to the one setup line in e2e/home-layout.spec.ts. **#1967** = claude/rush-hunt d326eb29e (10 bug fixes, holds #1966's commits), in its run; merges right after #1966. Next round goes to a new branch claude/rush-next (screen's helper builds it on rush-hunt; its local tip e336a898): rules abdb5341 (34 hero tricks; now merging rush-hunt + 4 fixes: arrow file by file, walkers between files, pieces piled on one spot, limit of 30), balance bc094c54d (hero prices 7-8, bishop's answer = jester; final sha due on rules' next), figures 3c6728c8 (pieces ready in 0.2 s at a quarter speed), packs (all 87 cards must fit; words at 1024x768). Then the bug hunter plays it again and figures films it.
- #1962: run on 11ab929d9 ended 2,495 passed, 1 failed (stranger.spec:101, fixed locally 49ea027c4), 4 retried: 3 its own (a frame drawn with the old width after a resize: to fix in the app), public-profile.spec:823 = the test measures right after a resize (main's fault, goes in the same push). Waiting for the author's one push. Part 2 has the 50 v 50's third row fixed; parts 2 and 3 wait for part 1.

- **Dec 31, 02:20Z**: #1962 (board edges part 1) at 11ab929d9: all seven points fixed, stills approved, full run going. Part 2 at 75f8d54ff (approved; after part 1 is on main: merge main once, plus the 50 v 50's half-cut third row at 360x640). Part 3 a396219be waits for part 1. #1966 (Rush) at 0374857cb in its run, nothing failed so far; merges only when green AND Eric has said yes to the one setup line in e2e/home-layout.spec.ts (asked, no answer yet). Rush's next round: rules c8fdcfca (bar.forward, off) then 29b61302 + 18 hero tricks (list approved with changes, being built; 17 heroes left); cards 619b44f17 (done); packs ad690c9da (done); screen's local branch fb89f603 (countdown waits for the pieces only; not pushed until #1966 merges); figures: pieces' shapes made ahead (session_01JuCWRrtuq1BohXmbTN8TLD); balance merging rules + cards; bug hunter's list due.

- **Dec 31, 01:54Z:** **Rush's first version = PR #1966** (claude/rush-screen 0374857cb: cards d5bdc38f, packs 3cdb1511d, figures 660988c0, balance 78bd5135; targeted lane; checked by eye at all 8 sizes on 43f15589). Merge waits for its green AND Eric's OK
  for one setup line in guard e2e/home-layout.spec.ts (no check changed). Next round, not in it: rules 80713bdb+ (pieces past the middle fill the bar), cards 74024ad8+ (cheaper cards, a deck wins 60%), balance (attacks worth it, hard 50-55%), bug hunt.
- Board edges part 2 approved by eye (29d057bb) with two small fixes asked; waits for part 1 (#1962, author still testing its fix).

- **Dec 31, 01:16Z:** Rush: cards f91b8180 (rules 2d4f3cb4 in, prices retuned; list to 200 in docs/ideas/rush-cards-to-200.md) = the set for Eric's first version; figures 660988c0 + eight fixes with the screen's helper. Balance f695dbc1: strong players
  lock up (75% to the whistle; blocking costs 5-50% of attacking) and the computers are too hard for a beginner (35-46% on easy). Helper 7 now owns RUSH's numbers and the computers' skill numbers; rules keeps the code. My limits: bar start >= 18 a step.

- **Dec 31, 01:05Z:** Rush: rules 2d4f3cb4 (real computer opponent; median 3.6 min normal; Rook + Hand ~40% of points, to be judged by helper 7), screen ad4aeff2 (heroes, effects, sounds in). Open with rules: levels 0:45/1:45, spacing 0.75-0.8,
  "zapped" event (the Fork's lightning never showed). Open with screen: card pictures cropped, tray feet, clock line, e2e spec, PR body (comes as a message).

- **Dec 31, 00:59Z:** Rush helper 6 (bugs) session_01JuCWRs5T5V3jN7x6RSaLcv, helper 7 (balance) session_01JuCWRrc43y9hxqKXkz7HHs. Looked at the screen 40a639c4f (360, 390, 1366): five fixes sent (card pictures cropped, hero drawings,
  feet cut in the tray, clock line, cards a0e76f9a). The screen's next sha + `notes/rush/pr-body.md` = the PR.

- **Dec 31, 00:57Z:** Eric (~00:55Z): "Keep going sounds good make it high quality, keep testing for bugs and balance etc". Added helpers 6 (bugs, `claude/rush-hunt`) and 7 (balance, `claude/rush-balance`); ids below in the next entry.
  Screen's branch 40a639c4f has rules eabfbb4c, figures d8aee197, packs 4a13944f in; cards a0e76f9a one commit ahead.

- **Dec 31, 00:43Z:** Rush: a battle plays start to end on claude/rush-screen 42372996 (looked at 360, 390, 1366; eight fixes sent). Packs/home 04bd0380 (three e2e setup lines, no check changed), figures a5fa96f7 (sheet sent to Eric),
  rules a42ff231. Next: screen merges all, sends the sha with CardFace in the hand; then PR (targeted), live, tell Eric how to try it. Look script: `scratchpad/rushlook.cjs` with vite on 5290 in `scratchpad/rushwt`.

- **Dec 31, 00:38Z:** Rush: rules fd0d1adc (runs, untuned), figures 7ee1d959, cards f704ecad (75 cards, read by me), packs 88da9782 (made-up cards still). Screen not pushed yet, asked. Calls: Fire not Firework; heroes reach two thirds
  alone; no shadows under pieces; `brc.rush`="0" shows Auto chess's button to an admin (for two tests' setup). Spare worktree `scratchpad/rushwt` runs a Rush branch.

- **Dec 31, 00:25Z:** **RUSH, a new mode (working name), Eric's ask (~00:20Z Dec 31):** real time, chess pieces wound up and sent across a board, first to 21, with boss-power cards on top; his second message: "build it closer to
  how the original game was, since it was simple and fun", scroll through the pieces and send them; cards an extra layer. "10 Opus on it, or 5 probably is enough." Prototype against the computer, takes Auto chess's
  button (admins only, my call: regular players' home stays). He'd like 200 cards in time. Design and briefs: `notes/rush/`. Shared types on `claude/gallant-hamilton-laoi45` c0b41c86b (**keep my branch for Rush until
  its PR; small fixes go elsewhere**). Helpers (Opus, high): 1 rules session_01JuCWRuGbrbkdjtTDqkACDu `claude/rush-rules`; 2 screen session_01JuCWRrefL2rQgHPAY66n94 `claude/rush-screen` (**where it all meets, the PR's branch**);
  3 figures session_01JuCWRrtuq1BohXmbTN8TLD `claude/rush-figures`; 4 cards session_01JuCWRtwKFFpxpg6qHkW4jF `claude/rush-cards`; 5 packs and the way in session_01JuCWRubaNYfKs7tPFFeJ8p `claude/rush-packs`.
  Show Eric the figures' sheet as soon as it's there. Told him my picks: computer opponent, 10 packs, chess values as points, levels rise together, hold to wind drains the bar.
- Main's run on c6985d7d6 finished: 2,492 passed, 0 failed, 1 retry (the known languages guard, question 7).

- **Dec 31, 00:18Z:** Main's run on c6985d7d6: one retry so far, the languages guard's Weekly Cup on a phone (ru, 1366 x 768): measured before the global chat's button had arrived. Known, cause read; the fix is in
  `claude/test-retries-guards`, which waits for Eric's question 7 (it edits guard tests). Merging goes on.

- **Dec 30, 23:57Z:** **Board edges part 3** (Auto Chess, puzzles, replays, watched games) approved at a396219be (`claude/board-edges-3`), body `notes/pr-body-board-edges-3.md`: waits for part 1 on main, then one merge,
  framed boards added to the shared check, new sha, PR. Main's full run on 3d2bf574f: 2,453 passed, 0/0. The next one runs on c6985d7d6.

- **Dec 30, 23:42Z:** **#1956 (Bramble's bubbles) merged and live**, main c6985d7d6; #1965 (dungeon-tokens' lit tile) merged. **#1962** (board edges 1): its full run found 12 failures, seven points, one
  main cause (the boss's bar made as narrow as the 288 px board at 360 x 640: it keeps 332 px now, the one exception to "flush"). My calls: 50 v 50 on phones shows one scoreboard row less
  (2 / 8 / 10), told Eric; 768 x 1024 keeps its rows, pieces beside the arrows; framed boards capped at 4.5 px. New sha due, then one full run; parts 2 and 3 wait for it.

- **Dec 30, 23:23Z:** merged and live: **#1961 the payment window** (main 61c504d6b): off until Eric adds STRIPE_PUBLISHABLE_KEY (pk_test_, to match the test secret key), so Pay still
  opens Stripe's page; steps in ERIC-SETUP. #1964 (dungeon-save's 4 s race) merged, main eb026a7cf. **#1965** (mine, d6a4b5bc8) = dungeon-tokens:147's lit tile read after a fixed wait.
  **#1962** (board edges 1) needs another round, four faults with its author: old 5 px bar check; Santa's frame meets the opening's name on a phone (frame capped at 4.5 px);
  names cut in a Tower floor's split bar at 360; one 8 -> 7 gap. Told parts 2 and 3 about frames and old numbers. Their runs wait for part 1 on main.

- **Dec 30, 23:08Z:** merged and live: #1960 (tutorials start right away, told), #1944 (etchings in game, admins only; main e19b790b7), and #1963 (two test faults).
  **#1964** (mine, 887f5bf28) = the dungeon-save test's 4 s race. **#1962** (board edges 1): match-screen.spec.ts:65 wanted bars of 5 px (4 now, by design); its run is
  left to finish to show every failure, its author changes that check, merges main once and looks for other old numbers. Then one more full run.

- **Dec 30, 22:16Z:** #1953 (tap your rank, profile tab) merged and live, main 9346e8afd, told. Board edges part 2 asked twice about the Hidden Boss's four boards on a
  computer: answer A (the big board stays centered, the three small ones grow; no guard changes) plus the watched player's name moving beside the small boards.

- **Dec 30, 22:05Z:** merged and live: #1958 (inventory filters, main 3d2bf574f, told) and #1959 (crate tap fix, main e1c4c59e0; its full run going).
  **#1963** (mine, de2bfbb86) = two test faults fixed at their causes: Chandy's smoke test (1...b5 kept the bishop from a6; the earlier reading "he leaves
  the bishop" was wrong) and the phone asleep in Squads. My branch was restarted from main.

- **Dec 30, 21:48Z:** merged and live: #1955 (puzzles hidden; main c9e09a7e7) and #1957 (sign-out gives up the seat first; main 7a63c118b, full run going). Told Eric.
  New heads testing: #1956 0a816a27d (Bramble's queen no longer crosses the board's edge; every spec), #1944 67cb95d4d (etchings, main merged in; every spec).
  **#1962 = board edges part 1** (claude/board-edges-1 f5682f46f, read, stills looked at, pictures sent to Eric; watcher running). Parts 2 and 3 started from it:
  session_01JuCWRtjCjBYS82UfCqijX2 (Squads, two boards, Hidden Boss) and session_01JuCWRtJGYbnh51WtvfvMRm (Auto Chess, puzzles, replays, watched),
  brief `notes/briefs/board-edges-2-3.md`; tell both when #1962 merges (merge main once). Also testing: #1953, #1958, #1959, #1960, #1961.
  Check-in trig_014GBZQfeCVQk14uTrgX3Rpp (22:34Z).

- **Dec 30, 21:25Z.** #1949 and #1952 LIVE, told. **#1956 Bramble: own failure** (bramble-whole.spec.ts:215 at 1920x1080: a new piece's first frames cross the board's edge; the guard stays, author narrows the drawing). Its crate-banner:381 second try was a real small bug on main -> **#1959** (mine, 2d15a76a3, targeted; merge on green, live check, tell Eric).
  New runs: **#1953** fea795aa4 (German friend button fixed), **#1960 tutorial-start** a4028d88a (targeted), **#1961 payment window** c7aa032d5 (full; then Eric's clicks one at a time). Still running: #1955, #1957, #1958, main d4974d79d. Waiting on: #1944's and #1956's new shas, board-edges-1.

- **Dec 30, 20:50Z.** Merged: #1954 (dungeon test's room, a2c289e64), **#1949 Back sweep (c9d5c8f66, LIVE and looked at)**, **#1952 champion scene (d4974d79d, going live)**. Main aa142f38 full run: 2,428 passed, 0/0.
  Opened: #1957 signout-seat (0d9d95e2e, full), **#1958 inventory filters (c4286e177, targeted; pictures sent to Eric)**. Running: #1955 puzzles, #1956 Bramble's bubbles.
  Waiting on helpers' new shas: #1953 (German 3 px too wide at 360; merge main in), #1944 (etching names too long; four conflicts with #1949), tutorial-start and stripe-new-tab (told #1949 is on main: one merge, one push), board-edges-1.

**20:13Z Dec 30.** #1955 puzzles hidden by default (6675ee326, runs every spec) and #1956 Bramble's bubbles (cf9d802d6, reviewed: one quick pass, its two changes in and read; runs every spec) opened. Eric has pictures of both.
- #1944 etchings B: its run failed one check of its own (the end page's etching buttons grow in four languages, languages guard, shard 8). Author session_01JuCWRuVL5LnwyGZCMpBaoF fixes it, merges main once, sends the sha; then one new full run. Its other retry (boss-smoke Chandy) isn't its own: SMALL.md.
- A page still open on the old code can crash at the first honey queen online: accepted while Bramble is admins only (in the decision note).

**19:53Z Dec 30.** Merged and live: #1950 (calm Turtle), told Eric. Merged: #1951 (1 v 1 clock line test). Main bebc4b192's run: 2,428 passed, 0/0. Main aa142f38c's run is going, bbf1367a5 waits after it.
- #1949 Back sweep: shard 17 failed on a very slow machine (dungeon-tokens:147 phone, twice); commented, the failed shard re-runs once. Its one retry (languages-shop "Crates…") is the known fault. Fix for the dungeon test: #1954 (mine).
- Open and running: #1944 etchings B at ef6f641af (full), #1952 boss tutorial's champion scene a134c85f1, #1953 rank tap + public profile tab e206ed85e, #1954.
- tutorial-start 2d5c824a0 is ready; it conflicts with #1949 in tutorial-kit.spec.ts, so its author merges main once #1949 is in, then PR.
- signout-seat: reviewer said MERGE at e7c08acd5; author puts two small fixes in first (leaveAndEnd's first read), then I read them and open the PR (full).
- inventory-filters: two small changes asked (row lined up on the left; "Etched" wider); pictures go to Eric after.
- Asked Eric: calm the Baboon, Goose and Snowman like the Turtle? No answer yet, don't nag.
- Later, small: the public profile's older texts (21 to 38 a language run over 20% longer than the English) aren't in the languages check.

**Dec 30, 19:25Z.** Main 62cadf9ae = champion price 250 (#1948 merged; its only retry was ranked-1v1.spec:609, tapped before the board settled after a resize: the fix is one line on `claude/gallant-hamilton-laoi45`). Inventory (#1945) live and told.
- **#1949 Back sweep** 14f8f2289 in its full run. After it merges: tell the payment window's author (session_01JuCWRvHWhU1uU15oq5nseZ) to merge main. "Add a bot" sticking was only `--repeat-each` with 2 workers (patch in SMALL.md / notes/patches).
- **#1944 etchings** author merging main. **signout-seat** e7c08acd5 (A to H in): last small delta with session_01JuCWRv3qvK5bixTvahUJx5, then PR, full lane.
- **New helpers:** inventory-filters session_01JuCWRto8NJmW7xqNHj9Wnn (Etched filter, the paper opens the etchings, delete off); turtle-calm session_01JuCWRtNZ1LKxWbHvMDjsCd; bramble-bubbles session_01JuCWRs25gctDvsWjn5fzNy (then one fresh review pass); rank-tap-profile-tab session_01JuCWRu1Lqhe8ZZs5wM99w6 (look A sent to Eric); tutorial-champion session_01JuCWRvrN8swVhLRfAweHpn (pictures sent to Eric; he has not answered; falls must land before the light); tutorial-start session_01JuCWRsf2vN4pmYRmPjLzNb; puzzles-default session_01JuCWRvL5V35qNSLxpcYdpm; board-edges-1 session_01JuCWRtDzowmF28zpqRaU3K.
- "That party has closed." came from a mark left in the browser before Dec 17; puzzles-default makes it forgotten silently.
- Later, Eric's: trade up 5 duplicates; a safe way to delete items (SMALL.md).

### Dec 30, 18:57Z
- **Merged and live:** #1939 captured pieces, #1947 50 v 50 party lead (main 39870d3da: 2,426 passed, 0 flaky). **#1945 Inventory merged** (bebc4b192; 2,428 passed, 0 flaky): live check, tell Eric.
- **Eric's new asks:** champion price 250 (**#1948**, 912e09db0, full run under way); tutorials (session_01JuCWRsf2vN4pmYRmPjLzNb `claude/tutorial-start`; session_01JuCWRvrN8swVhLRfAweHpn `claude/tutorial-champion`, first pictures go to Eric);
  puzzles hidden by default and the old party note (session_01JuCWRvL5V35qNSLxpcYdpm `claude/puzzles-default`); the Turtle's calm loop (`claude/turtle-calm`, brief turtle-calm.md; its list of the other champions' big gestures goes to Eric).
- **Etchings** (#1944) told to merge Inventory in and push once, then one full run. **back-sweep-2** (bfb3264b1): one-line change and main, then its PR with every spec. **Payment window** (108651780, accepted) waits for the Back branch on main.
  **signout-seat**: author on A to H. **test-retries-guards** c69e14183: five causes, waits for Eric's question 7. **Board edges 1**: session_01JuCWRtDzowmF28zpqRaU3K building.


**Dec 30, ~17:09Z.** Main 201c566f8 (#1946, Settings never moves as it loads; live, looked at). Main 3b56fe20 (Vela): 2,414 passed, 0 failed, 0 retried. Runs on 2fbe8634 and 201c566f8 still to read.
- **#1939** captured pieces 4ccb0ba91: second full run under way (511 passed, 0 failed so far). After it: live check, tell Eric, board edges build.
- **#1945** Inventory: first run ended 2,412 passed, 4 failed: autochess-board:61 and :999 (move to 1366x768), German's "Check your trade" (one line too long), and the languages guard's Weekly Cup page (not its own: "Turn on chat" comes with the account's answer). Author pushes the three once -> new full run.
- **#1947** 50 v 50 party lead 968c288d9 (targeted), opened 16:59Z.
- **#1944** etchings waits for Inventory, then one full run.
- **claude/back-sweep-2** 52015b36b: reviewer MERGE. Two leftovers being added (Auto chess's Forward, scoresheets.spec to historyGo); then main merged in after Inventory -> PR, every spec.
- **claude/signout-seat** 76a9e5edd: reviewer MERGE; a last round of small points under way (messages only) -> small delta -> PR, full lane.
- **claude/stripe-new-tab** 7f321696f: reviewer NOT YET: two small screen bugs (Back after a bank's check; the first payment's answer over a second window), five small points; no money finding. With its author -> same reviewer's delta -> PR.
- **claude/test-retries-guards** 7301943681: four guard tests, a fifth (the Weekly Cup page) being added. Waits for Eric's OK (question 7).
- Stripe step 6: he clicks "Create destination" and says done. Don't remind him.

**Dec 30, 16:07Z.** Merged: #1942 (Vela: new name, hair fix; live and checked), #1941 (a party's seats are for its members' accounts), #1943 (a Battle Tower party's Resign and away words); main 2fbe8634f, deploy and main run being watched. Running: #1944 etchings in game (126b3758a), #1945 Inventory (9e3c8a71c); whichever merges second has a small conflict in EndScoresheets.tsx. #1939 captured pieces: its author is fixing 6 width checks (GitHub's letters).
- `claude/crowd-party-lead`: author merging main now, then its PR. `claude/back-sweep-2`: sha in about an hour, then PR with every spec. `claude/signout-seat`: review said not yet (8 points), author fixing, then the same reviewer's delta. `claude/settings-still`: Settings no longer jumps as it loads (cause of walkthrough.spec:274's retry), being built. `claude/stripe-new-tab`: payment window over the game, pictures sent to Eric, browser tests to do, then an independent review.
- Main run 489177cc0: 2,412 passed, 0 failed, 2 retries: friends:718 (fixed by #1937) and squads-three-boards:337, whose cause is the test (a timer held before the jump's number is set). Its fix joins `claude/test-retries-guards`, which waits for Eric's OK (question 7).
- Stripe steps 1-5 done. Step 6 (live webhook): waiting for Eric to say it's created; the signing secret stays in Stripe until opening day.

### Dec 30, 15:22Z
- **Merged and live:** #1940 (faster speech placing), #1937 (test clock); main 191eaead, its full run under way.
- **Open:** #1942 Vela (targeted; director read the diff and sheets, no separate review), #1941 party seats (full), #1939 captured pieces (full run done: 2,417 passed, 6 failed, all its own: the end page's step box in other languages, two 16-letter names; one push coming, commented on the PR).
- **Inventory** 9e3c8a71: complete in code, last local round running; body and final sha to come, then PR. Picture sent to Eric.
- **Payment window** (`claude/stripe-new-tab`): switched from a new tab to Stripe's embedded Checkout in a window over the game; pictures at 390x844 and 1366x768 first, for Eric.
- **signout-seat** under review; back-sweep-2, etchings-in-game, tower-party-words: authors merging main; crowd-party-lead waits for #1941.
- **Stripe with Eric:** steps 1 to 3 done, step 4 (receipts) asked; then 5 (Tax off, description) and 6 (live webhook). Opening list: a Google Voice number in place of his before the first real sale.

**Dec 30, 14:36Z.** Eric is awake; seven numbered questions out (mythic boards; rank boards 250; etchings list; the party that stays together; champion on check; gift clips; the three guard tests = `claude/test-retries-guards` 69f5abbc). Act on each by number; don't repeat them.
- **New from him:** the locker becomes **Inventory** everywhere, with a row under "Shop & crates" in the left menu (`claude/inventory`, brief inventory.md, session_01JuCWRsZLs98qcVkFCySL4S). **Stargazer:** new name (offered Nova, Lyra, Eclipse, Stella), hair over the left eye, sleek star armor in place of the dress (`claude/stargazer-look`, brief stargazer-look.md, session_01JuCWRsYvp71ncg1HMro2wD; step 1 = three outfits for him to pick).
- **Merged and live:** #1927, #1935, #1936, #1925 (main 97fc64373; its main run being watched). Main c5606d79 green, 2,408.
- **Open:** #1939 captured pieces 11e228ea (full), #1940 speech-search 0297b635 (targeted; merges first), #1937 test fixes c43f6abb (merges after #1940). #1938 closed: etchings B covers it.
- **Next PRs:** party-squads 547e2ea4e (full, body pr-body-party-seats.md) once #1940 is in; tower-party-words (merges main once first); crowd-party-lead ab126df5 after party-squads; back-sweep-2 (reviewed; one line for Forward, then its merge with main); etchings-in-game (merging main); signout-seat 98c5de72 (in progress, needs one review). Board edges build after #1939 (board-edges-build.md, three PRs).

**Dec 30, 12:47Z.** Eric asleep; "merge anything you want" stands. Merged since the last entry: #1932 1 v 1 feel (42e02587, live), #1927 Battle Tower
parties (1b6fbb72, live), #1935 way home when a game doesn't answer (e4e92412). In their runs: #1936 feel-2 (d5657ff9). #1925 etchings A: one real
failure (an etching's name 9 px too wide on the reveal card at 320 x 568), its author is on it and merges main. Then: etchings-end-line (589f542b),
etchings B, back-sweep-2 (fixing its review; also a live fault: Daily Quests open, Back, Forward leaves the site), tower-party-words (cheaper search for
the champion's words, floor 99's words), captured pieces (a9e994b89, reviewed; merges main after #1936), party-squads (merging main now, then its
reviewer's last look). Retries helper session_01JuCWRtDxKvEDKjhbAnuWZd, branch claude/retries-dec30: friends:718, landing:982, signup:104,
ranked-1v1:1276: all four the tests' own, causes read. 50 v 50 party's leader check: session_01JuCWRu8hbixgj51qXkJSwY (claude/crowd-party-lead).
Board edges: final pictures stills/board-edges dd0baf15, brief notes/briefs/board-edges-build.md; to Eric in the morning, built after captured pieces.

**Dec 30, 11:45Z.** Full runs going: #1932 feel-1 d607a0336, #1927 tower party 2c9408a04, #1925 etchings A 5ce52b2d5; targeted #1935 328d2ae67; main 97438fa2. 9755c76c's main run: 2,380, 0/0.
Next, in order: #1925 in → tell etchings B (merge main once), PR for claude/etchings-end-line 589f542b (the end page's etchings line on a visit's first 1 v 1), back-sweep-2 merges main. #1927 in → PR for claude/tower-party-words 1502c0055, party-seats' author merges main. #1932 in → PR full-e2e for 1v1-feel-2 d5657ff90 (contains feel-1; no extra merge needed), then captured pieces.
- back-sweep-2 review: NOT YET, four ways off the site (kept game reopened in a new tab; second Back in a tower battle; party then Shop then Back twice; Forward after a Back); author fixing; my call: Back does nothing once a 50 v 50's seats are filled or in a room's fight. Reviewer session_01JuCWRvR1tgV97kFmf8Ndqz takes a second look.
- Board edges: C is out for boss fights (cuts Bramble and Chandy off), in for Squads. Boss fights at 360x640 = A (board 289 px, names shrink instead of "…"); upright tablet: the board gives up the px, figures stay over 100. Eric sees the pictures in the morning.

**Dec 30, 11:25Z.** Merged on their own green full runs: #1933 Octopus and Stargazer (adeebc79, live, 2,388 passed 0/0; both found in the live game's files) and #1934 the seven small fixes (97438fa2, 2,381 passed 0/0). bbc5a292's main run: 2,375, 0/0.
- #1935 the way home when a game you come back to doesn't answer (small-fixes-dec30-2, 328d2ae67): targeted run going.
- #1932 feel-1 at d607a0336 (check.mp3 list, side-same-size waits for the figures' own sizing): new full run going. feel-2 takes the same merge, sha to come.
- Captured pieces: reviewer closed six of seven; the last (the end page's step text has one width, so the clock stays put) pushed as 15a4cf8f8, its author's word to come; no third look needed.
- In the morning to Eric: champion clips (scratchpad morning/), then ask about their sounds; the board-edge overviews.

**Dec 30, 10:45Z (Eric asleep; "merge anything you want").** Main 9755c76c5: #1928 (Back on every screen, 715d121e) and #1929 (admin switch on the server) merged and live, looked at. Main's run on bbc5a292: 2,375 passed, 0/0.
- #1933 champions at 3342f002f (review's word fixes, main merged in), full run going. #1934 seven small fixes (847d5bf59), targeted run going; its author checks BackPage's card behind the loading cover (small-fixes-dec30-2).
- #1932 feel-1 (7f02ec4c): piece-sounds.spec.ts:73 needs check.mp3 in its list; side-same-size.spec.ts:16 read the figures before they were resized (retry). Author fixes both in one push after the run ends, with main merged in.
- Party seats: both reviews say merge, c87a0780b; waits for #1927 on main, then a short last look at the merge.
- Back sweep 2: Back never leaves a running game however it was opened; a finished one's page it leaves.

- **Dec 30, 10:05Z.** **#1931 (50 v 50 rank words, XP when cut) merged** (f97b6e9b, live, looked at; its one retry was #1928's bug). **Main's run on 881ac2ff green** (2,372 passed, 0/0). **Both champions done and joined** on `claude/gallant-hamilton-laoi45` a586a198 = **PR #1933** (full run going; reviewer session_01JuCWRrgzyQy6GyRQ9q6zbk, brief `briefs/review-octopus-stargazer.md`); clips and looks for Eric in scratchpad `morning/`. **#1932 = 1v1-feel** 7f02ec4cd (full run going; then feel-2, then captured-pieces). Party seats' review fixes in at c87a0780b, same reviewer reading the difference. Smallest phone, boss fights: helper trying C (pieces under the board, room from the top row).

- **Dec 30, 09:45Z.** **#1928 (Back): the retry was a real bug** (home reopened a window closed before its first effects ran; forced 6 of 6 on main's code), fixed at f8d50d105, new run. #1929 now 308596025 (main merged), full run; **#1931 = crowd-rank-words** 3c38313c, full run, sheets fine. **Party seats** is on `claude/party-squads` (e8f684c59): reviewed, MERGE AFTER FIXES, fixes going; its PR opens after #1927 merges into it (review details by message only). **Captured pieces**: reviewed at dfbdd65c2, seven fixes going (looking back shows the pieces of that position). **Board edges build brief**: `briefs/board-edges-build.md`; no guard position changes; at 360x640 the board would go from 310 to 289 px so the pieces fit: a picture with that and with the pieces in the arrows' row is being drawn for Eric to pick.

- **Dec 30, 09:10Z.** **#1924 (clocks after a phone sleeps) live** (2,353, 0/0), **#1930 (docs, Chandy's frame budget) merged**; main bbc5a292. feel-1 told to merge main, then feel-2. **#1927 (tower party): one real fault**, hidden-boss-room.spec:138 on a computer (the champion's words touch a teammate's edge; speech-place.ts), else 2,355 passed: author fixing, merges main, new full run. **#1928 (Back): 801 passed, one retry in its own area** (home-layout.spec:942 "boss": the picker still open after a close): author finds the cause before it merges; etchings A still waits for it. **#1929 (admin-as-player) conflicts with #1924** (`connect`'s last parameter in lobby.ts): author merging, then a new full run. New helper: small leftovers (`briefs/small-fixes-dec30.md`).

- **Dec 30, 09:00Z.** #1910 (a board for White and one for Black) and **#1909 (50 v 50 party, 2,358 passed, 0/0) merged and live**; main 881ac2ff3, its run watched. #1928's branch merged main (06962e3f), run going. **#1925 (etchings A) conflicts in Crates.tsx: its run canceled; its author waits for "#1928 is on main"**, then merges main once. **#1929 = admin-as-player** 375026a4c, full run. crowd-rank-words merges main now; squads-party-seats started off main. Captured pieces dfbdd65c2: stills looked at, fine; reviewer started (`briefs/review-captured-pieces.md`); no PR until feel-1 and feel-2 are in. Board edges: overviews checked (stills/board-edges 8ca2ff3e), shown to Eric in the morning; build adds shorter party rows and a 3 px trim. Chandy's @perf: the game is no slower, the result follows the machine (claude/chandy-perf, docs only); the proposed self-timed slowdown isn't taken up now.

- **Dec 30 08:24Z.** MERGED: #1923 (closed windows stay closed), #1922 (three tutorial lines), #1926 (dock test); main d788ad98. OPEN: #1910, #1909, #1924, #1925 (full runs), #1927 tower party (1fb65805b), #1928 Back sweep (e48423ace).
  WAITING: `claude/tower-party-words` (daf1381e3 + the crate's line coming; PR after #1927); `claude/1v1-feel-2` cb8287787 (reviewed, fixes in; after #1924 and feel-1; one import conflict in OwnBoard.tsx told); `claude/back-sweep-2` coming; captured-pieces (five fixes told, then full lane with a review).
  CHAMPIONS: both looks checked and good, touches sent, step B going. BOARD EDGES: `stills/board-edges` measured (7 px everywhere); captured pieces being redrawn to message 194, overview pictures by ~13:00Z, then Eric sees them. Build after captured-pieces: three PRs. He decides: the clock bar 4 px instead of 6; board-layout guard positions.
  #1925 and #1928 both touch Shop.tsx: the second one merges main once.

- **Dec 30 07:52Z.** main 6bf5d5bf live, looked at, no new live errors. Night helpers: Octopus session_01JuCWRthBgy1xuGSZN8xXDL; Stargazer session_01JuCWRw5LFgG284CuEYPc6r; board edges session_01JuCWRuHrGZnMtUXZFytY9P; feel-2 review session_01JuCWRvxmMoqUvHb1nmzrk9;
  Chandy's frame budget session_01JuCWRrzvDrKgjes7k41nYR (`claude/chandy-perf`). Runs going: #1909, #1910, #1922, #1923, #1924, #1925, #1926. Check-in 08:48Z.

- **Dec 30 07:49Z. Eric (message 195, going to bed): "Go ahead and merge anything you want, and keep grinding through stuff."** Merging is open again. Merged: **#1920** (Safari menus), **#1921** (party marks and Kicks), **#1919** (closed notices): main **6bf5d5bf**.
  Stripe: "I never got to the Stripe thing, but I will." **Two more champions overnight, no mockups, live by the morning** (`briefs/eric-dec30-octopus-stargazer.md`): the Octopus with a pneumatic drill and a sailor hat (`claude/champion-octopus`), the Stargazer
  with a hovering planet on her staff (`claude/champion-stargazer`); briefs `champion-build-dec30.md`, `champion-octopus.md`, `champion-stargazer.md`. Then twelve, 8.3% each. I check the looks, join both on my branch, one independent review, merge.

- **Dec 30 07:43Z.** **Message 194:** captured pieces: two stacked, then a tiny ×3 at the upper right; tight, even gaps; he likes the rest ("for the most part it does look good"). New pictures sent, builder told. He didn't answer about
  merging: still waiting for his OK (#1920 and #1921 green, 0 flaky; #1921 = 937 passed).

- **Dec 30 07:36Z.** **MERGING IS WAITING FOR ERIC'S OK:** auto mode blocked my merge of #1920 (Safari menus, 9231be41, green, 0 flaky; "Destructive or Unwanted Actions"). Nothing was merged; main is still dd509602. Asked him; no merge by any other route.
  **PR #1926** (dock-line-retry f06d83d0, one spec): the cause of main's one retry is the test's own (410 and 390 px with no frame between; forced 15 of 20 before, 0 of 20 after). All ten open branches fit main.

- **Dec 30 07:31Z.** Full runs going: **#1909** (50 v 50 party, 952930d4), **#1924** (wake-fresh, b2214489; reviewer's last look clean), **#1925** (etchings part A, 859f798e; LONG=1 for its area page), #1910 (0d556ab4).
  Board edges in every mode: session_01JuCWRuHrGZnMtUXZFytY9P (`stills/board-edges`). Back sweep: told yes to change front-door.spec.ts's Auto chess step (Back on its first page goes one screen back).
  When merged: #1909 → tell crowd-rank-words' and Squads' authors; #1910 → admin-as-player, captured-pieces; #1924 → 1v1-feel; #1925 → etchings part B.

- **Dec 30 07:30Z.** **Message 193 (Eric): everything around the board the same small distance from it, in every mode; no box around the 1 v 1 clock; pairs of captured pieces on a diagonal.** New mockups sent (`briefs/pics/board-edge-*.png`);
  1 v 1 goes into `claude/captured-pieces`; every other mode: new helper, brief `board-edges.md`, pictures first. **Main's run on 884a1ffc: one retry** (boss-dock.spec.ts:507 phone); session_01JuCWRvRbsXWv4pDyWUX8u1 is on it,
  branch `claude/dock-line-retry`: main counts as red, nothing else merges until it's in. **#1920 green** (434 passed, 0 flaky, 9231be41), waits for that. **PR #1923** (back-reopens, 7d368c80) running.

- **Dec 30 07:14Z.** **#1918 (soundtrack follow-up) MERGED, LIVE** (main dd509602; 84 passed, 0 flaky). **Eric decided the captured pieces (message 192):** all of them left of each clock, no background, in the
  order taken, first one beside the clock; pawns as one pawn and a tiny gray number; two of a kind stacked; a fixed container, the name gives way. New mockups sent. Building: session_01JuCWRw1KeBfsuhGiBeE5xx,
  `claude/captured-pieces` (off feel-2). **PR #1922** (gifts part 5, a33d6272) going. **back-reopens** 7d368c80 ready → PR. #1910's full run going.

- **Dec 30 07:05Z.** **#1917 SCREEN FITTING MERGED, LIVE** (main 1d2245079; 2,335 passed, 0 flaky; live look normal). **Eric's message 190:** Focus mode gets a flag icon on top (Offer a draw, Resign)
  and a move list below; and Auto Chess's Back brought back the friends window he had closed: cause = `homeIntent` in App.tsx never cleared; helper session_01JuCWRudcfDQ6tyKdZHXx6m,
  `briefs/back-reopens.md` (part 1 the fix `claude/back-reopens`, part 2 the sweep `claude/back-sweep`). **Message 191:** captured pieces: one small pawn left of each clock, tap = a bubble with all
  of them, in every mode, one line in a tutorial; the move list with no box. Mockups sent (`briefs/pics/focus-captures-*.png`), `briefs/captured-pieces.md`.
  **#1910** at 0d556ab4, full run going. **#1909** conflicted with #1917: its author is merging main. **Etchings A**: one small fix + main, then its PR; **B** (3d97f79d) waits for A on main. **1v1-feel** f5f5d211
  and **feel-2** 744bd7b3 ready, wait for wake-fresh. Chandy @perf (perf.spec.ts:482, line 538) fails on plain main too: someone should look.

- **Dec 30 06:56Z.** **PR #1921** (party-hidden-2 5be62989, Kicks and marks of a party of four, targeted) going. **etchings-blacksmith (A)** 915fcf206: looks checked by me on every sheet, fine ("4/3 etched" is meant: a crate-found etching sits outside the three); the reviewer's delta is under way → then PR full-e2e.

- **Dec 30 06:50Z.** **#1909** (50 v 50 party) new sha 9977d3e4, full run going. **PR #1920** (other-browsers 9231be41: Language, Country and birthday menus 44 px in Safari on a Mac; the other browser faults were the test browsers' own; targeted) going. **wake-fresh** 69a40320: the reviewer found two ways a lost link drops engine work (a judge's quick answer, the boss's checker); both being fixed, then PR full-e2e.

- **Dec 30 06:40Z.** **PR #1919** (test-retries part A: closed notices stay closed after a reload; "Turn on chat?" closes on the tap; 3fb68040, targeted, runs every spec). Part B `claude/test-retries-guards` 69f5abbc is ready but edits guard files: **needs Eric's OK** (ask once, plainly, after his Focus mode pick). **party-tower** 4d42270a (main merged in): plays four more things, then final sha + body + stills → reviewer's look → PR full-e2e. For the party-together design: Invite greyed for a friend who was kicked.

- **Dec 30 06:42Z.** **#1914 (soundtrack page) MERGED, LIVE** at hunchess.com/soundtrack (main 12989192; 2,322 passed, 0 flaky; signed out it shows the sign-in page, as meant). Follow-up **PR #1918** (soundtrack-2, 2660bbe4, targeted) running. **party-hidden-2** ec4554c7: looks approved on all 8 sizes; merges main in once more (boss-party.spec.ts), then its PR. **gifts part 5** (three lines): `claude/gifts-5-lines`, session_01JuCWRsJpWGNmHoPqgJmHvY.

- **Dec 30 06:32Z.** **#1913 (Squads party) MERGED, LIVE** (8b163dbf). **#1916 (Welcome Chest opens properly, gifts part 1) MERGED** (main 884a1ffc; admins only, like the tutorials; 0 flaky). `squads-party-seats` waits for #1909 only; `party-tower` merges main in (startQueue), then its last short look. Focus mode's option 1 or 2: asked, not answered.

- **Dec 30 06:30Z.** **#1915 (Boss Battle with two bots) MERGED, LIVE** (main 6c031026). **Eric on Focus mode's phone screen (message 189): "Offer a draw" and "Your move" look out of place.** Mockups SENT (`notes/briefs/pics/focus-*.png`): 1 (my pick) = no "Your move" (the running clock is already dark), board centered, Offer a draw + Resign in one row at the very bottom; 2 = both in the gear menu. Computer: only the "Your move" pill goes. Waits for his pick; then a small light-lane job (where "Your first move: 19 s", "Reconnecting…" and a draw offer's Accept / Decline go must be settled in it).

- **Dec 30 06:20Z.** Causes read for three retries, none their PR's own: `boss-powers.spec.ts:175` (no move keeps the freeze possible in some positions), `fairplay.spec.ts:432` (a notice's OK is lost by a reload right after: a real small fault, `keepalive`), Chess Town in the languages guard (a boss spoke in the town chat while one page was slower). So #1915 and #1913 may merge with these. Helper on all of them: `notes/briefs/test-retries.md`; its guard-file part waits for Eric's OK.

- **Dec 30 06:18Z.** **PR #1917 SCREEN FITTING** (`claude/fit-screens` f530262df, full-e2e; board fills its box; reviewer's last look at that under way). On green + clean look → merge → tell Eric. #1909: last look clean; its author merges f9a924c1d, sign-out stays on Settings, finds why one sign-in test came up as a guest → sha → run. wake-fresh is now full lane (an optional `awake` in the hello).
- **The reload that hangs when a new version arrives: only with a debugger attached** (Playwright always is one). About 75 reloads without one all answered. Nothing to change in the game. A spec that allows service workers (town, town-street-load, install, long-play, maia), swaps one and reloads can hit it. `global-chat.spec.ts:101` isn't that: it blocks service workers; cause still unknown.

- **Dec 30 06:12Z.** **#1906 FOCUS MODE MERGED, LIVE, told Eric with pictures** (main f9a924c1d; 2,316 passed, 0 flaky). #1910 (board per color) conflicts with it (App.tsx, Duel.tsx): run canceled, author merges main in and makes Focus mode's screen use the White/Black/Random board too, then a new sha and full run. Etchings B, 1v1-feel, etchings A and party-crowd told to merge f9a924c1d. 1v1-feel still waits for wake-fresh.

- **Dec 30 05:58Z.** **#1908 (Hidden Boss with four real people) MERGED, LIVE** (main b969ba23; its one retry was global-chat.spec.ts:72's reload, a known fault not its own; the fit reviewer looks into the cause with the new-version reload hang). #1909's run on aacb10a24 canceled: one import line conflicts with #1908; its author merges main in, then a new full run. `wake-fresh` (review: no blockers, 6 small fixes) and `party-hidden-2` merge main in now. `fit-screens` 4d4136efe's delta is clean; the board strip is left. `admin-as-player` 2164df90a waits for #1910.

- **Dec 30 05:36Z.** **PR #1916: the Welcome Chest opens properly, last end card, locker walk without the second pawn** (`claude/gifts-1-chest` 06ee96f3b, targeted; looks checked by me on all sizes and frame by frame). **`fit-screens`**: one more fix before its PR (in a fitted window the board leaves up to 8 px beside its frame). A reload that hangs when a new version arrives in the page's first seconds: the fit reviewer checks it on main.

- **Dec 30 05:26Z.** **`crowd-rank-words` reviewed: no blockers.** Rule kept on the true facts (a Random opening's first cut is after 10 turns: only 7 to 9 answered of 10 is new), the "missed more than half" text dropped, five translations shortened; merges main after #1909 -> PR full-e2e, no second review. **`fit-screens`** 4d4136efe (review's points in, main 96aa031d in): delta by session_01JuCWRrT5Jd5Jev352ZwQn9 -> PR full-e2e. **`admin-as-player`**: delta clean, the ladder's state moves to /api/me (admins only) in the push that merges main after #1910. **Firefox/Safari:** Resume and Back are only the test browser's faults; a missing town square is real on a Mac in Firefox 144 and 153 ESR, fine in 162.

- **Dec 30 05:21Z.** **`claude/soundtrack-2`** 2660bbe48 ready (seeking no longer logs a false error; the zip still can): PR once #1914 is on main, body `notes/pr-body-soundtrack-2.md`; after it's live look at the Worker's error count. **`claude/party-hidden-2`**: full size wherever Kick fits, boss shrinks along where not. Party of four's own ratios: SMALL.md.

- **Dec 30 05:19Z.** **#1909**'s short look on d0ccc1f1e: three fixes in one more push (Leave while connecting made a new party; signing out while a Squads party searches; the tower's join words), main merged in -> sha -> look at those three -> new full run. Its run is canceled. Runs going: #1906, #1915, #1908, #1913, #1910, #1914, main 8d54fff6 then 57c2d2dc.

- **Dec 30 05:09Z.** **#1912 merged: crowded Chess Town, own name on top, the lobby's maker keeps Start; main 57c2d2dc8617, live** (2,314 passed, 0 flaky). `claude/1v1-feel` conflicts with main in duel.ts (it merges main anyway after #1906 and wake-fresh). **#1914**: delta clean; the cut-off log line goes to `claude/soundtrack-2` (session_01JuCWRtX2zoF2MLCEYdvu6E). **`claude/squads-party-seats`** starts from main after #1913 and #1909, covers the 50 v 50 too, full lane.

- **Dec 30 05:14Z.** **`claude/wake-fresh`** c29549904 (a phone's clock right after a sleep; a second socket beside the first): independent review started (`notes/briefs/review-wake-fresh.md`); merges main after #1908 -> PR targeted (runs everything); then `1v1-feel` merges after it. **`claude/admin-as-player`** 28afc772b: review's fixes in, delta by session_01JuCWRw2veFnfEyYZ3FEVv9; merges main after #1910 -> PR full-e2e.

- **Dec 30 05:10Z.** **New-player gifts: clips fixed, every join read frame by frame, SENT to Eric** (stills/new-player-gifts da3548e48; design c9ea27596; still 10 taps; champions, coins and tokens are one sentence each in words already there, purity left out). Not yet answered; part 1 goes on (now also: the locker walk's two pawns for 0.9 s, a real fault on main; the wait before the champion). `crowd-rank-words` reviewer: session_01JuCWRsJnmGFUTjAEvn2zey.

- **Dec 30 05:03Z.** **#1909** at d0ccc1f1e (10 s limit on Find match, signing out leaves the parties): last short look by session_01JuCWRtygd9xnsqiP8DMJ7m, full run going. **`claude/crowd-rank-words`** 76105a7e0 looks right on all sizes; independent review started (`notes/briefs/review-crowd-rank-words.md`); merges main after #1909 (scene-views.tsx) -> PR full-e2e.

- **Dec 30 04:58Z.** **#1914 soundtrack** at 7db6535ec (seven points fixed, new full run, delta under way). **`claude/party-hidden-2`** f36261e30: looks right, sent back for one thing: the 85% must keep pawn against boss (eric.md:106), and only where the size needs it; then merges main after #1908 -> PR (targeted).

- **Dec 30 04:57Z.** **Screen fitting's review in** (7cbec53c3: no crash, lost game or safety problem): author fixes a dark flash on light loads, a refused frame, the spec with the switch off, two loading lines -> delta by session_01JuCWRrT5Jd5Jev352ZwQn9 -> PR full-e2e. Our scripts use only real window sizes from now on (an odd size gets the frame). **Blacksmith's review in** (2 blockers: the reveal could show and wear another item; the picker didn't scroll): author fixing six points, merging main -> delta by session_01JuCWRw1LdsRJxCQCnVUhNu -> PR full-e2e. **Party towers:** one more lead fix (everyone cancels in the waiting room) goes in before its last look; the second of #1913 and party-tower keeps both `delete` lines in `startQueue`.

- **Dec 30 04:50Z.** **#1911 merged: Bramble's Circus Unicycle and Honey Wand, main 96aa031d137c, live.** Its one retry was the known tokens' picture race above. `claude/etchings-blacksmith` conflicts in shops.ts (author merges main with the review's points).

- **Dec 30 04:51Z, Eric (message 188):** "I don't think those things you mentioned for the tutorials, you can just, you can add a line, but they don't need their own like separate thing, like for the champions, coins, purity, etc." -> a sentence inside words already there, no new stops or pop-ups (gifts helper told).

- **Dec 30 04:50Z.** **Known test fault, cause read:** `languages-shop.spec.ts` "Crates, with the ones you don't have" measured a tablet page before the boss tokens' pictures (their own chunk, `TokenArt.tsx`) were in, once, in #1911's run: "the same elements as English" missed 14 canvases. Not #1911's. Fix (guard file, so with Eric's next yes to a language-test change; adds waiting only): in `languages-guard.ts`'s quiet poll, count `.token-art:not([data-drawn])` as still loading. Same kind as the Weekly Cup page's. **Etchings B** at 303296a8c, waits for #1906. **Etchings A** at 2f33e3fbc, looks right; waits for its review. **#1910** a0f294e8, **#1913** d0450a657 (reviewed, final), **#1908** 1e3573b6 (delta clean): runs going.

- **Dec 30 04:39Z.** **#1907 merged, main 6136691d3866, live** (the "made with AI" line out; two test fixes); main's run ebf2e61d clean (2,312, 0 flaky); 8d54fff6's covers the tower shop and clocks. **New-player gifts design in** (`docs/ideas/new-player-gifts.md` on `claude/new-player-gifts`): decided from Eric's own words: Fire and Ice in the crate at 0.5%, Santa's Board 1% (table B); etching keeps the Legendary/Mythic rule, the block on welcome and tutorial items lifts; five gap lines get built; crates skip owned items. Told Eric; its clips are being fixed (white flash, doubled pawn), then SEND them. **Part 1 (Welcome Chest's opening, last end card)**: session_01JuCWRsF3HxDBAStCQLkkJr, `claude/gifts-1-chest`, brief `notes/briefs/gifts-1-chest.md`. **Etchings B:** second look clean; two small points, then merges main after #1906.

- **Dec 30 04:29Z (real clock; the entries just below ran a few minutes ahead).** **#1914 soundtrack:** review in, author fixing 7 points (each request through the same gates as every other; songs streamed, not held in memory) -> new sha -> delta by session_01JuCWRrMRypseNEoDMM1sRB -> new run and watcher (its run is canceled). **#1908** at 1e3573b6, run going, delta by session_01JuCWRtygd9xnsqiP8DMJ7m. **Etchings B** at 5337b302: delta by session_01JuCWRtEngZ32hL3E1otEjp; merges main after #1906. **admin-as-player:** review in (no blockers), author fixing 5 small ones -> delta by session_01JuCWRw2veFnfEyYZ3FEVv9 -> main after #1910. **fit-screens** at 7cbec53c3 (off switch), review going.

- **Dec 30 04:36Z.** **#1915 Boss Battle with two bots** (`claude/party-boss` f183e2b08, targeted but runs everything; conflicts with #1910 in app tower.ts: the second merges main in). **Eric's messages 186 and 187 (~04:21Z):** his Windows folder showed the OLD song set (26 loose files from an earlier zip; Jefferson = Grex) beside the new folder, he'd already uploaded the old ones; sent him the three he lacked as single files (28 Santa, 29 The Holiday Dungeon, 30 Bramble). Lesson: a new download never takes an old one's name.

- **Dec 30 04:30Z.** **admin-as-player** at b25e0706f (all unit tests pass), waits for its review and for #1910 to merge. **For the opening PR (#1846): empty `ANYONES` in `packages/app/src/drawing-switches.ts`** (`?fps`, `?crowd` for everyone until then).

- **Dec 30 04:28Z.** **#1914 soundtrack page** (`claude/soundtrack` e7fb5840b, full-e2e) open; reviewer "Review: the soundtrack page". **Screen fitting** done at 8acf50025 (`claude/fit-screens`, body `notes/pr-body-fit-screens.md`): reviewer session_01JuCWRrT5Jd5Jev352ZwQn9; the author adds one switch that turns it all off; then PR full-e2e; live unless Eric objects to the four pictures. Conflicts with #1909 in account.ts (whoever is second). **Firefox and Safari** helper session_01JuCWRtVzzBx1NmkCsqqPVv, `claude/other-browsers` (brief `notes/briefs/firefox-fixes.md`): Resume and Back after a reload in Firefox. Blacksmith's reviewer: session_01JuCWRw1LdsRJxCQCnVUhNu.

- **Dec 30 04:22Z.** **Etchings part A** (blacksmith) done at 2014dff28 (`claude/etchings-blacksmith`, body `notes/pr-body-etchings-blacksmith.md`); I looked at all 8 sheets: three small looks to fix, fresh reviewer (brief `notes/briefs/review-etchings-blacksmith.md`), then PR full-e2e. It may go in before part B; B's author then merges by hand. **#1906 Focus mode** at 087c57c7c, full run going. **#1909 50 v 50 party:** the delta found two real ones (Find match grey for good; signing out leaves the party connected): being fixed, run canceled. **#1907:** its one re-run is going.

- **Dec 30 04:13Z.** **#1913 Squads party:** its review asks one change (told to the author by message); run canceled, new sha → a short look by session_01JuCWRrLrWSqNZa5hfQba5f → new run. **Clock times** measured (session_01JuCWRt4mBXR2VqpAxbUiSj): 50 v 50 and Squads clocks are off by under 0.2 s on wifi and LTE, so left alone; only a phone that slept mid-game can show 2 to 10 s too much: small fix on `claude/wake-fresh` (ask for the turn afresh when the page is shown again; targeted). `claude/match-clock-times` never merges.

- **Dec 30 04:10Z.** **#1910** (a board per color) failed one unit test for real (`arrival.test.ts`, the whole answer of /api/me now has `boards`): run canceled, author (session_01JuCWRw12JBPq2ZKqEDuCM9) updates it with the two small review points and main merged in → new sha → new watcher → merge on green. **Server knows the admin switch** done at f9038804f (`claude/admin-as-player`, body `notes/pr-body-admin-as-player.md`); my call: `?fps` and `?crowd` stay anyone's until the opening (Eric, Oct 30); author merging main, all unit tests, new sha; fresh reviewer session_01JuCWRw2veFnfEyYZ3FEVv9 (brief `notes/briefs/review-admin-as-player.md`). Merges AFTER #1910 (both touch admin-view.ts, api.ts). The author's abuse notes stay out of the repo.

- **Dec 30 04:16Z.** **Eric (message 185, ~04:02Z):** hasn't read anything since his last message; asked where he downloads the soundtrack → SENT him all 27 songs as one zip (71 MB) with Spotify's local-files steps for an iPhone; he gets the link when /soundtrack is live. **#1913 Squads party** (`claude/party-squads` 43d85fe8d, full-e2e) open; delta by session_01JuCWRrLrWSqNZa5hfQba5f (`queue.left`). **#1907:** languages guard's Chess Town canvas not drawn in 40 s, twice, on one slow machine: commented, one re-run of that job is set; if it fails again it's real (cause to look for: two software-drawn towns at 1920x1080 at once). **Etchings:** the end page will read the game's own record (`GET /api/scoresheets?game=CODE`), approved.

- **Dec 30 04:10Z.** **#1912 crowded town** (`claude/party-rest` 3ab124177) open, watcher; stills looked at, two sent to Eric (tags before/after): goes live on green unless he wants a change. **Etchings in game:** review found three real faults; author (session_01JuCWRuVL5LnwyGZCMpBaoF) fixing, same reviewer (session_01JuCWRtEngZ32hL3E1otEjp) waits for the sha; still merges main only after #1906.

- **Dec 30 04:06Z.** **#1904 is LIVE**, live site looked at. **Boss party** (`claude/party-boss` 3bef0d076) read and its stills looked at: good; one change asked: the bots KEEP their Last Stand power-ups (Eric, Oct 7), and a bot's power-up arrow stays hidden until you pick; then PR. Its five looks left for later: end page's "2nd of 3 in the crowd" beside your own two bots; the header's "P3/3"; Chub & Chirp's carrots over the phone's PTS / ELO header; the right-hand bot behind a wide weapon; the left bot's "…" behind your head at 360 px. **1 v 1 feel's link** delta clean (216 drop runs, none wrong): it now waits only for #1906.

- **Dec 30 04:03Z.** **Mythic boards' second look:** clips looked at (all good) and SENT to Eric; asked: Fire & Ice way 1 (fire and ice chase each other, my pick) or way 2 (fire running inside ice)? Clips `stills/mythic-boards` 614e8ea6. Its helper (session_01JuCWRrkUKnM1PQiX9RopXT) waits; step 2 after #1910 and his answer: trim way 1's cost, room for the move list in the shop preview, plus the two points at the end of `briefs/mythic-boards-2.md`. **#1911 Bramble's rides** open, full run, watcher. **#1906**'s old run failed for real on a French line in /settings (told its helper) and is canceled.

- **Dec 30 04:00Z.** **#1904 (1 v 1 clocks) MERGED 8d54fff6** on a clean full run; waiting for live. Focus mode told to merge main (#1906 is next). #1910's second review: no blockers, merge on green. New: `briefs/match-clock-times.md` (50 v 50 and Squads, measure first).

- **Dec 30 03:56Z.** **Screen fitting:** the four today-beside-fitted pictures looked at (good) and SENT to Eric; goes live on review + green unless he wants a change. Its helper merges main, then final sha → fresh full-lane reviewer → PR full-e2e. **#1910** now at 5a882ecf1 (one added test). **Party lead:** the author adds four fixes (the tab that pressed goes; misses cleared; 2 min when nobody ever came in; over only after 3 misses AND 5 min), then a last look. **1 v 1 feel** e9da34d2: resend first, no reconnects on a slow server; delta by session_01JuCWRs33E1UBAE2gZ1sfc8; waits for #1904 and #1906.

- **Dec 30 03:49Z.** **#1910 board per color** open at ad98ea195 (full run); delta by session_01JuCWRtMV27hghM3DCatZBo; the author holds a `playerView` test unpushed. **Party lead** 889cfb8c7: delta review running (session_01JuCWRrLrWSqNZa5hfQba5f). **Bramble rides** reviewed, no blockers; author takes a Handbook hint out and merges main, then PR. Etchings B reviewer: session_01JuCWRtEngZ32hL3E1otEjp. Screen fitting: told to merge main and send four pictures for Eric.

- **Dec 30 03:47Z.** **Etchings part B** ready at 489ea233d, all pictures looked at: good ("SCORESHEET" on the profile and "Mitre" change with part A). Fresh reviewer started (`briefs/review-etchings-in-game.md`). Order: #1904, #1906, then B merges main and gets its PR, then A.

- **Dec 30 03:42Z (real clock).** Tower shop LIVE, Eric told. **Squads party** reviewed at 90e8bb036, no blockers; author adding one regression fix and four small ones, then PR (full-e2e) + delta by session_01JuCWRrLrWSqNZa5hfQba5f; it doesn't wait for the towers. After the towers merge: a left-behind friend's line should say the party is in a game (session_01JuCWRvBr99L6cV4K8k8Uje). **Soundtrack** page done at 87f322504, pictures sent to Eric (goes live on green unless he wants a change); author adding: an account needed, a Settings row, the light slider; then one review of the Worker part and a PR with everything.

- **Dec 30 03:42Z.** #1905 (tower shop) MERGED b1f76771 on a clean run; tell Eric once it's live. #1908 and #1909: reviewed (hidden: a unit test red on a renamed name, plus three small; crowd: four small); runs canceled, authors fixing, then deltas by session_01JuCWRtygd9xnsqiP8DMJ7m and new watchers. 1 v 1 feel: a slow server must not reconnect; author adding the resend, then a delta by session_01JuCWRs33E1UBAE2gZ1sfc8. New helper: session_01JuCWRtv6KvtF5zsFHjHvvC (new-player gifts, design only); session_01JuCWRvb8MXKDP2Z5xmpWDa (admin-as-player); session_01JuCWRrvZnvbXCs3oQZ3VDV (Bramble rides review).

- **Dec 30 03:42Z. ERIC (voice note, cut off at the end: "you kind of understand everything,"):** STRIPE shelved, ask again tomorrow night (reminder set, Dec 30 evening Central). MYTHIC BOARDS fine; he hadn't seen them move (clips sent); wants Fire & Ice's fire and ice to interact and a small "that's cool" moment on each: brief `mythic-boards-2`, session_01JuCWRrkUKnM1PQiX9RopXT, clips to him before anything's built. PRICE 250 each, not 800. NEW: a Chessboard Crate (every board, rarer ones rarer, not tradeable) and a free first etching after the tutorials, plus any missing walkthroughs: brief `new-player-gifts`, design and pictures first.
  Asked him: does Fire & Ice go in the crate or only come from the Stranger (my pick: only the Stranger); do the seven rank boards (400 today) come down to 250 too (my pick: yes). NOT answered yet: the etchings list, the party design and names, the champion's reaction to check.

- **Dec 30 03:35Z.** #1907 now b4f1a401 (also carries the two test fixes; watcher bu4aotau7). Board per color: review clean but for S1/S2, author fixing, then delta by session_01JuCWRtMV27hghM3DCatZBo and the PR. Bramble's rides DONE at 57bcd811: reviewer started, PR after it (body `pr-body-bramble-rides.md`). Etchings A early look good, SENT to Eric. 1 v 1 feel 5825ffd4: `link.ts` read by the clocks' reviewer; PR after #1904 and #1906. Check sounds c1 to c3 SENT; middle (125 ms) unless he says. New job: `claude/admin-as-player` (the server knows the admin switch).

- **Dec 30 03:23Z.** OPENED: #1908 party-hidden (d0e98aa1, watcher bn880s3i6), #1909 party-crowd (0c674abb, watcher b7tbtboj9), both full-e2e; one fresh reviewer for both, session_01JuCWRtygd9xnsqiP8DMJ7m (brief party-pages-review). Board per color: reviewer session_01JuCWRtMV27hghM3DCatZBo (brief board-per-color-review); author merging main in (Crates.tsx), then PR full-e2e. Focus mode (19ff40c7) waits for #1904, then merges main once. `claude/fit-screens` conflicts in account.ts with main: tell it when it reports.
  Follow-up branches given out: `claude/crowd-rank-words` (50 v 50 pages say "Unranked" while the rank moves; being cut counts for XP with half your turns answered; full lane), `claude/party-hidden-2` (marks over hats, phone group, others' looks in his room), `claude/party-rest` gets invite notice in the Colosseum, wrapping, badge place, a private lobby's maker gets Start back.
  Champion on check: B's and C's pictures and clips SENT to Eric (session_01JuCWRrMjaqdKT58vniFM2g waits for his pick; my pick B, C's brace as an extra). 50 v 50 ring pictures go to Eric before #1909 merges.

- **Dec 30 03:25Z.** #1903 (admin sweep) MERGED ebf2e61d; its two retries read, not its own: `recluse.spec.ts:389` asks for floor(time / 35 s) lines while his gap may be 36 s (140 s gave 3, asked 4); `autochess-board.spec.ts:893` waits 5 s for "buy" while the page is still in "meet". BOTH TO FIX in a small test PR of mine. Next for #1903: tell the server about the switch (full lane). **Eric's YES: the "None of it was made with AI." sentence comes out: #1907** (6a8476a0; Handbook, front page in six languages; light lane; on green merge and tell him). He asked for the open questions: sent again as a numbered list (etchings list, Mythic boards, party design, Stripe step 5). 1 v 1 clocks: delta review clean, merge #1904 on green.

- **Dec 30 03:15Z.** Soundtrack: 27 whole tracks (73 min); my call: MP3s at 128 kbps in the app's files (~70 MB, committed once), Worker first so hidden songs go to admins only, zip streamed. ASKED ERIC: cut "None of it was made with AI." from the Handbook's two lines (content.ts 722 and 733), only on his yes. Check sound: C with a longer gap (c1/c2/c3 coming). Etchings in game: early look checked, the phone pop over your rank goes back.

- **Dec 30 03:10Z.** #1904 at e755db5ad (review's faults fixed; full run; delta review by session_01JuCWRs33E1UBAE2gZ1sfc8). #1906 red on one unit test of its own (tutorial-duel.test.ts reads a fixed file list; moved marker): helper fixing, run canceled. Main 3102fa420 all clean (2,309 passed). Party lead: `setAlarm(0)` fault found live by two testers, being fixed. Check sounds A/B/C sent to Eric; he said drop the AI-credit talk: never raise it again. Open with him: check sound, etchings list, Mythic boards, party design.

- **Dec 30 03:05Z (real clock; the four entries below are stamped too late).** Champion on check: session_01JuCWRrMjaqdKT58vniFM2g (drawings first). **Party lead review: two fixes** on party-tower (no upper limit on the hold; 50 v 50's Leave), with session_01JuCWRs5cFXnn6otrperTNX, delta by session_01JuCWRrLrWSqNZa5hfQba5f. **New etchings list** `notes/etchings-new-list.md` sent to Eric in short; on his yes tell part A (session_01JuCWRu5gXRUCcv2ESVPnhj). My call: Checkmates stays in Silver; a game counts only after 5 moves by each side.

- **Dec 30 ~03:55Z. ERIC (message 179, voice):** 1 v 1 ideas: 1 promotion YES, 2 Always queen NO, 3 red glow YES, 4 looking back YES. Sounds fine except CHECK: a quick double tap like other sites' (three takes coming). NEW: your champion does a short threatening animation when you give check, all champions, off in Focus mode (brief `champion-check.md`, drawings first). **Spotify: he only meant his own offline files; NO public release** (soundtrack helper told; only the page stays).

- **Dec 30 ~03:35Z.** Soundtrack helper session_01JuCWRtX2zoF2MLCEYdvu6E. **Focus mode = PR #1906** (ee65b903f, full run; pictures sent to Eric). **#1904's review: two faults** (bot freeze after a sleep; your clock showing too much after a sleep), back with session_01JuCWRu5CFkUsyQBCbBMy7r, its CI run canceled; delta review by session_01JuCWRs33E1UBAE2gZ1sfc8 next. Bramble's final ride sounds sent to Eric. 1 v 1 feel merges after #1904 and #1906 (its new sounds go into `FOCUS_SOUNDS`).

- **Dec 30 ~03:20Z. ERIC (message 178): the whole soundtrack in one place he can always reach: /soundtrack on the site AND ready for Spotify.** Brief `briefs/soundtrack.md`, branch `claude/soundtrack`. Rights checked song by song before any goes to Spotify. The distributor's sign-up and fee are Eric's. The songs were composed in code by Claude, so a distributor's AI question must be answered yes (told Eric); the Handbook's sounds line is his own choice and stays.

- **Dec 30 ~03:10Z. 1 v 1 feel: four drawings and six sounds SENT to Eric** (`stills/1v1-feel` a4d4d3f6c): 1 promotion column on the pawn's file, 2 "Always queen" switch, 3 red glow on a king in check + sound, 4 looking back at moves mid-game. Built only after his yes, as a second branch; low-time sound A is in until he says otherwise. Items 1 to 9 (premoves, tab title, sounds…) finish without them.
- Etchings helpers: A session_01JuCWRu5gXRUCcv2ESVPnhj (`claude/etchings-blacksmith`), B session_01JuCWRuVL5LnwyGZCMpBaoF (`claude/etchings-in-game`); the new list from session_01JuCWRuoS1cg1EoNVHHQYWU at `notes/etchings-new-list.md` (Eric sees it first, then to A). Party lead reviewer session_01JuCWRrLrWSqNZa5hfQba5f.

- **Dec 30 ~03:05Z. ERIC (message 177):** "Left menu can stay, 1 - yes please fix away do anything to this feature to make it better tbh, right now I think a popup happens once per game on your own screen when you do something that counts towards your etching, check this I could be wrong, add this as disabled as well during focus ranked, 3 - sure, just make it something subtle like a wheel moving idk, for the etching lmk if it thinks there's better ones to add or replace too which come up more often sounds like we need to change some". So: focus mode keeps the left menu and shows no etching pops; the BLACKSMITH IS A YES (both reversals): briefs `etchings-1-blacksmith.md` and `etchings-2-in-game.md`; the UNICYCLE IS A YES at 0.4%, sound = a subtle rolling wheel (no bell, no organ), and my pick for the wand is the quietest too; a proposed new list of etchings goes to Eric before it's built. The switch `TRACKERS.enabled` stays off until he has tried it.
- Still open with him: Mythic boards (all five, 800 coins, wider window), party design (names always showing in Chess Town).

- **Dec 30 ~02:55Z. #1905 (expected number) OPEN: the tower's shop as a stand** (`claude/tower-shop-stand` c1fbd45a3, full run). Pictures checked at all 8 sizes; design approved by Eric (message 172). Merge on green, then tell him.

- **Dec 30 ~02:50Z. Party lead fix ready:** `claude/party-tower` caae92c11 (20 s after a drop, 60 s after a game, 50 v 50 too; two tower faults fixed in 6e1adb41d). One reviewer for it and Squads' seats: brief `notes/briefs/party-lead-review.md`. Tower first into main, then Squads. The six party branches merge with the tower's without conflict (Squads + crowd too).

- **Dec 30 ~02:47Z. #1904 OPEN: 1 v 1 clocks and coming back** (`claude/1v1-clocks` ac5b289d7, full run; reviewer session_01JuCWRs33E1UBAE2gZ1sfc8, brief `notes/briefs/1v1-clocks-review.md`). Merge only after the review. Conflicts to expect: `claude/1v1-feel` in `duel.ts` askDraw (keep `sendDraw(…)` and `link.ask()`), `claude/focus-mode` in `DuelVote.tsx` (`closedAt` goes with `winDelay`). After it: the same time fault in 50 v 50 (`net.ts`, ~31 places) and Squads (`squads.ts`, ~15), its own job.

- **Dec 30 ~03:00Z. Board per color: early look SENT to Eric** (no question; goes live after review unless he objects).
- **Party tests:** town (`claude/party-rest`): many riders arriving froze the town (fixed), your own tag was under others' (fixed); allowed: the 12 different rides nearest you, the loading card doesn't wait for others' rides, a tag mostly covered by a nearer one fades (Eric sees pictures first). Boss (`claude/party-boss`): bots' picks show as they're made (Eric's Oct 30 rule); same-move arrows show every color, tower too.

- **Dec 30 ~02:55Z. #1903 OPEN: the admin sweep** (`claude/admin-sweep` 749bf0256, full run). Settings, Testing: "See the game as a player". List: `notes/admin-sweep-list.md`. After it merges, a small job: tell the server the switch is on, so an admin's tower, bonus/boss crates and crate etchings are a player's (its items 3 to 5); the claw machine's "+3" button goes with it; the drawing switches go behind the test switches at the opening.
- Party lead fix: d4399685b on `claude/party-tower`, for every kind of party; hold after a game becomes 60 s. Squads' helper tries it with its own fix. One reviewer for both once pushed.

- **Dec 30 ~02:50Z. The party that stays together: design `notes/party-together-design.md`, pictures `stills/party-together`, SENT to Eric.** Asked one thing: build it like this, with your party's names always showing in Chess Town (exception to his near-only name rule)? My calls: up to 8; join by link too; the home button turns gold (not the pawns on the card).
  After his yes: five parts in order, part 1 after the tower's lead fix and Squads' `placed` fix are merged. Full lane for 1 to 3.

- **Dec 30 ~02:40Z. Five Mythic boards SENT to Eric** (`stills/mythic-boards` 4f9915a1): Fire & Ice (earned), Starlight, Firefly Garden, Colosseum, Crown Jewels. Asked: build all five at 800 coins, with the wider computer shop card? The helper waits; step 2 after board-per-color merges, full lane.
- 50 v 50 party tester: friends get the queue's dashed ring in the cut grid (own last commit, Eric sees a still first).

- **Dec 30 ~02:30Z. Party faults so far:** (1) tower: the lead passes to whoever is back first after each floor (also a reload); fix for EVERY kind of party goes with the tower helper (`claude/party-tower`, own commit first; then tell Squads' helper the sha). (2) Squads: a friend or away member who opens the invite mid-game lands on an error page; fix with Squads' helper (`placed`, `squads-party.ts`). Both change saved party state: one reviewer for both.

- **Dec 30 ~02:30Z. #1902 (three guard fixes) MERGED** as 3102fa420 (2,309 passed, 0 failed, 0 flaky). Main's own run being watched.

- **Dec 30 ~02:45Z. Etchings report `notes/explore-etchings.md`** (pictures: branch `claude/explore-etchings`, `stills/etchings-look/`). Keep and polish; switch stays off. SENT to Eric with one question: build it like the drawings (etching as the one word, the walrus does the work, first-time fix, trade wait shown before paying, dead counters dropped, tapping a pawn in a match shows its etchings)?
  The last one reverses his crate-only choice of Dec 16 and "etching" replaces his "Scoresheet" of Dec 14, so nothing is built before his yes.

- **Dec 30 ~02:35Z. 1 v 1's code report `notes/explore-1v1-code.md`** (8 findings, core sound). Fixes: brief `1v1-clock-fixes.md`, branch `claude/1v1-clocks` (1, 2, 4, small ones; full lane, reviewer after). 5 (send an unanswered move again) goes with `claude/1v1-feel`. 3 (silent opponent) waits: first find how soon Cloudflare closes a dead socket. 6 (faster test starts) needs Eric's OK for the guard tests: later.

- **Dec 30 ~02:30Z. 1 v 1 played by hand: report `notes/explore-1v1-play.md`** (10 findings, nothing broke a game). Fixes: brief `1v1-feel-fixes.md`, branch `claude/1v1-feel`. For Eric with pictures later: promotion picker by the pawn + always queen, the check glow, looking back mid-game.
  Questions for him later, one at a time: claim the win when the other is gone ~60 s in long games (today you wait out their clock). Giving clock time back for lag: stays as decided Oct 16 unless he asks.

- **Dec 30 ~02:25Z. Focus mode's early look SENT to Eric** (stills/focus-mode). Asked: should the computer's side menu go too during a focus game (board centered)? The helper keeps it until I answer, made easy to remove.

- **Dec 30 ~02:20Z. Bramble's rides: mock-ups SENT to Eric** (stills/bramble-rides 46919088, code 98bfe491; helper session_01JuCWRsMrJqzJTjYWeCS68x waits for my word). Waiting on him: the look, a Honey Wand sound (A stretch, B jar, C drip), a unicycle sound (A bell, B organ), the odds:
  wand 2% today (the brief's 0.4% was wrong) → 1.6%, unicycle 0.4% (as rare as a crate rider; 9 to 1 would be 1.8 / 0.2). Step 2 must mark it as Bramble's crate only (else Weekly Cup and Welcome Crate odds move) and fix the Handbook's "the only item" line. Nobody has listened to the sounds yet.

- **Dec 30 ~02:20Z. Eric: parties.** (1) A tester for each mode with more than one person (looks with extra pawns, bugs): brief `party-test-common.md`, sections boss, tower, hidden, squads, crowd, rest. They fix their own mode's bugs; shared party code goes through me.
  (2) A party that stays together from mode to mode, with the friends window as its home ("start a party" on top, who's in it, promote, kick): design and pictures first, brief `party-together.md`. Sessions:
  - boss session_01JuCWRrpm3AmvSPvDX1nSq2 `claude/party-boss`; tower session_01JuCWRs5cFXnn6otrperTNX `claude/party-tower`; hidden session_01JuCWRsHeJT7DRQZH5QiDcB `claude/party-hidden`
  - squads session_01JuCWRvBr99L6cV4K8k8Uje `claude/party-squads`; crowd session_01JuCWRu8hbixgj51qXkJSwY `claude/party-crowd`; rest session_01JuCWRtFFUWaarn4jtJqCwK `claude/party-rest`
  - party that stays together (design) session_01JuCWRvV8hDwUJhJmj7rHWF, `notes/party-together-design.md`, `stills/party-together`

- **Dec 30 ~02:10Z. Eric's newest:** tower shop design liked ("New shop looks much better") = build it. New: focus mode in 1 v 1; a board for White and one for Black with "?" = random owned; look over 1 v 1 ("flawless"); a few Mythic boards for sale, one a twinkle,
  one Fire and Ice (earned: the Stranger on floor 30), with a preview in the shop; look at the etchings and blacksmith ("half assed", he doesn't know what it needs). Mock-ups first: Bramble's rides, Mythic boards. Helpers (briefs of the same name), all from main:
  - tower-shop-build: session_01JuCWRv2wrD1a8HCWgg19sn `claude/tower-shop-stand` (targeted)
  - focus-mode: session_01JuCWRvvFZAP1jVE6HYVws5 `claude/focus-mode` (targeted; Eric: its own clean, stripped screen loaded as the match loads, told the helper; early stills to Eric)
  - board-per-color: session_01JuCWRw12JBPq2ZKqEDuCM9 `claude/board-per-color` (FULL lane, reviewer after; early stills to Eric)
  - explore-1v1-play: session_01JuCWRvC3Yjc4mRhmriY2nt; explore-1v1-code: session_01JuCWRrNYxLsjQfriSoxo7m (reports only)
  - bramble-rides: session_01JuCWRsMrJqzJTjYWeCS68x `claude/bramble-rides` (mock-ups, stops for Eric; then FULL lane)
  - mythic-boards: session_01JuCWRrkUKnM1PQiX9RopXT `claude/mythic-boards` (mock-ups, stops for Eric; then FULL lane, after board-per-color)
  - explore-etchings: session_01JuCWRuoS1cg1EoNVHHQYWU (report and mock-ups only)
- **Screen fitting, my call (02:10Z):** 1280x600 is fitted (0.78) though letters shrink; the helper raises only speech, LVL and etching pops on the laptop layout, if no guard moves. Eric was told text that reads worse won't go live like that: he sees 1280x600 today beside fitted BEFORE the merge.
- **Admin sweep's first answers:** unlimited power-ups = Practice mode in his own Settings (players can't have it); the Handbook is the same for him and players (terms, privacy lines mention testers).

- **Dec 30 ~02:00Z. Eric's new asks** ("gonna try to knock out as much as we can these next 2 days"):
  1. **Battle Tower shop revamp:** he sees a proposed design BEFORE anything is built. The director is drawing it (page: `town/TowerShop.tsx`, `tower.css` `.tws*`; alone at `/tower-shop-preview.html`).
  2. **Bramble's rides:** the Honey Wand exists (Mythic, in his crate) but its sound is a copy of the Magic Carpet's: make it its own (sticky honey), send it to him.
  3. **A second, even rarer ride for Bramble: a unicycle** (his own, `bramble-circus.ts`), with its own sound. Mock-up with its odds to Eric first; crate odds = full lane.
- **#1902 OPEN** (a04a30f9, full-e2e): the three guard test fixes, Eric's OK.

- **Dec 30 ~01:47Z. Screen fitting, calls made:** computer windows only (tablets and phones are scaled already); ordinary windows stay as today; the test build
  frames nothing unless a test asks. Watch the small windows (1280x720, 1280x600): text may shrink; the helper stops and shows me if it reads worse. Later: move the
  e2e computer project off 1280x800 (a layout players won't see once this is live; its guard specs need Eric's OK).

- **Dec 29 ~18:25Z. Where screen fitting would start** (measured, not built; Eric asked, no answer yet): a computer window stays as today at width 1315 to 1920, height 661 to 1080,
  shape 1.5 to 2.3; or width 900 to 1023, height 640 to 860. Anything else is fitted. 1366x650 misses by 11 px (Settings runs off the side menu in a battle, today too): in the real
  build tighten the menu at the laptop size itself, so the limit can be 650. 1280 wide misses only for the shop's 4 crates a row: fitted at 0.87 to 0.94. Past the point by
  resizing: fitted at the next load. Helper waits for my word.

- **Dec 29 ~18:20Z. Sizes proof done** (session_01JuCWRsqB7giXoVxEkmpWap, `claude/fit-real-sizes` 8d57ac3c, pictures `stills/fit-real-sizes` e30ca114): the game in a same-origin
  frame of exactly a real size, scaled with CSS `zoom` (a transform where that fails); no layout rule changes; Chromium only so far, try a real Mac and iPad. Sheets for 3440x1440
  and 1100x900 sent to Eric. My plan if he says yes: ordinary browser windows near a real size stay as today ("past a certain point, it's just supposed to scale"), the frame
  is for wide, squarish and very big windows; phones never. Costs: Back/address, sign-in, Stripe and installing go through the outer page; little old code is deleted.

- **Dec 29 ~16:00Z.** Eric (153): bank account, Stripe activation and live webhook are NOT done (page and ERIC-SETUP corrected); wants one step at a time. His Applications list
  shows three apps: Stripe webhook, bc-kb (not ours), hunchess.com; the public pages' app was never made. Told him: hunchess.com app → Edit → Destinations → Manage
  public paths → /terms /privacy /refunds /prices /contact /assets/* /fonts/* → Apply → Save. When he says saved: check those from here with no headers (200), and that / and
  /api/status still answer 302. Then step 3: Stripe activation. Sent him Bramble's and Santa's songs. #1893's delta review: no blocker, small fixes in b63d33f6 and after.
  Later, small: a 1 v 1 page RELOADED while searching starts its minute again (new tab id) though its clock goes on: send the old ticket's id beside `search` after `expired`.
- **Dec 29 ~15:45Z. Eric's answers (messages 150, 151):** practice bots STAY for the opening, but join a person's 1 v 1 only after a minute → #1893
  (full lane; reviewer session_01JuCWRuiSs95vcgU1ghxApf). NO to the champion's save stepping in more often and NO to the stalemate replay: one save a
  game and chess's own rules stay; never raise either again. Wide columns out (#1679 parked). **Only the 8 real screen sizes are built; every other
  window is fitted to one, scaled as one piece, blank space around it** (standing rule, eric.md, CLAUDE.md, in #1893). A wide monitor: same height,
  blank sides. iPads: a smaller real screen (sideways built Dec 8 and 13). Next: a small proof for in-between computer windows and tall monitors,
  pictures to him first. The chest's Epic outfit: "Sure, whatever. That's fine" (stays as built; ticked). Setup page rev 40: bots ticked, the three no's and picture 5 gone.
- **#1892 (ban code) MERGED (31328171) and live**, its own run 2,307/0/0. **#1894 (held items on rides) OPEN**, full run; its helper is done
  (session_01JuCWRw2DyDdkc6Z4xQkFco). Lettering still running. Next slot: town map names, then the opening's other private fixes, then the sizes proof.
- **Dec 29, ~15:05Z: running.** Main 0280a01b's full run CLEAN (2,307, 0 retries); db6c51ab's run going. #1892 ban screen code OPEN (full-e2e, 29471d45; read line by line by the
  director, every code path sits behind a proven sign-in). Helpers: lettering session_01JuCWRrWWC9BFZauxun14qF (claude/game-lettering), rides session_01JuCWRw2DyDdkc6Z4xQkFco
  (claude/rides-whole-item). Next slot: town map names.

- **Dec 29, afternoon: Eric went through the pictures on his setup page.** YES to 1 lettering, 2 held items on rides, 3 town map names, 4 ban screen code (ticked,
  rev 38). Helpers: `briefs/game-lettering.md` and `briefs/rides-whole-item.md` now; `briefs/town-map-names.md` next; ban code is the director's (full lane, reviewed).
  **5 (#1679, wide columns): NOT NOW** ("not worth trying to fix now"): stays a parked draft, never merged without a new yes. **His idea of sizes (his words):** only
  "maybe like 8 or so actual screens" are built and checked, and "weird ratios ... automatically fitted to one of those". That was NEVER BUILT: the 8 key sizes are what we
  check; in between the page flows and the board changes size. Dec 2's "4 to 5 different known like ratios" became a list for checking only. Told him; a job for after the opening if he wants it.
  Until then: don't propose or build fixes for single in-between window sizes. Still to answer on the page: practice bots, champion's save, stalemate, Epic skin.

- **Dec 29, 14:18Z: #1891 MERGED: both guard tests wait for the right moment (Eric's yes).** `languages-xp-wait.patch.md` and `bramble-land.patch.md` are used up. Main's full run on the merge being watched; once it's clean, main is no longer red and game changes merge again. Still waiting for his OK some day: the 'chat off' test (`chat-off-hold.patch.md`).

- **Dec 29, ~14:02Z: Eric said "Yea" to both guard changes** (languages XP wait, Bramble's landing). In one PR from my branch; merge when green.

- **Dec 29, 14:00Z: #1890 MERGED (tower save's test).** Left to do: Eric's yes for the two guard patches (`languages-xp-wait.patch.md`, `bramble-land.patch.md`; the latter's plain run passes at all 10 sizes). After his yes: both in ONE PR from my branch, note + PR list of changed checks, merge when green.

- **Dec 29, ~14:00Z: main's run on 24b71512 (#1889): 2,305 passed, 2 retries, both causes proven, both tests' own.** (1) tower save's test looked once a second for a 0.86 s moment: fix PR open. (2) `bramble-whole.spec.ts` measured him mid-drop: `notes/briefs/bramble-land.patch.md`, a guard, WAITS FOR ERIC with the languages XP wait (asked together).

- **Dec 29, 13:00Z: #1889 MERGED (24b71512): Bramble's Last Stand test counts his splats.** Main's run on 3c6195ac: 2,305 passed, 2 retries (this one, and the languages guard's end page again, 'a climb over', same cause). The languages guard's XP wait still needs ERIC'S OK (asked in chat). After his yes: apply `languages-xp-wait.patch.md`, PR, merge when green.

- **Dec 29, 13:00Z: main is RED on c1ec7dad (#1887): the languages guard measured 1 v 1 end pages before their XP counted.** Cause proven, not the game's fault, not #1887's: `notes/briefs/languages-xp-wait.patch.md` fixes it but edits a guard test, so it WAITS FOR ERIC'S OK (asked ~13:00Z). Until then no other game change merges. Main on 3c6195ac (#1888) had one retry: Bramble's swing count in king-attack.spec, a wrong number in the test; its fix PR is open.

- **Dec 29, 11:30Z: #1888 MERGED (3c6195ac):** CI drops a silent checkout after 60 s; the setting is seen in the checkout step's log, the retry itself unproven until a real stall. No open work of mine left but main's runs on c1ec7dad and 3c6195ac. No helper running.

- **Dec 29, 11:16Z: #1887 MERGED and LIVE (c1ec7dad): the finisher's hits end at the ground; three lines reworded.** Main's full run on 38a0c405 (#1886) was 2,305/0/0; the one on c1ec7dad is being watched. **#1888** open: a hung `git fetch` in CI is dropped after 60 s and retried (shard 12 of #1887 hung 53 min in checkout; same kind of stall the day before). Merge when green.

- **Dec 29, 10:16Z: #1886 MERGED and LIVE (38a0c405): the Sumo Wrestler and the T-Rex, ten champions at 10% each.** Reviewed (MERGE), PR run 2,305/0/0, both found in the live site's files, no new errors, practice bots playing. Nobody has listened to their sounds: ask Eric. **#1887** open (c. 10:12Z): the finisher's hits end at the ground above the name (four champions crossed it), three lines reworded; merge when green. Main's full run on 38a0c405 being watched. Helpers for both champions and their reviewer are done and idle.

- **Dec 29, 09:29Z: the Sumo Wrestler and the T-Rex are joined in #1886** (my branch, cd945ce2; full-e2e). Pictures looked at, both fine. Reviewer session_01JuCWRrpyw64S8mAsQfH4fY running (brief review-sumo-trex.md). Merge when green and reviewed: Eric asked for both live overnight without waiting for him, 10% each. T-Rex helper session_01JuCWRs919eyBd1KwwHKRMK still sends his last report.

**Dec 29, ~07:30Z. Eric tested Bramble: "Seems fine for now."** Then: two more champions overnight, live with no mockups to him (`notes/briefs/eric-dec29-sumo-trex.md`):
the Sumo Wrestler (`claude/champion-sumo`) and the T-Rex (`claude/champion-t-rex`), briefs `champion-build-dec29.md`, `champion-sumo.md`, `champion-t-rex.md`.
Ten champions, 10% each (the Snowman stays out). The director checks the looks, one independent review, then merge and tell him in the morning. Both helper places are taken: Sumo session_01JuCWRtsQM9hqMXn9ZMspsU, T-Rex session_01JuCWRs919eyBd1KwwHKRMK.


**Dec 29, ~06:35Z.** Main 7ebb2d91 (#1884, tower tests `playTo`, on top of Bramble): full run CLEAN, 2,297 passed, 0/0. The run before (1e8c8f77, Bramble):
2,296 passed, 1 retry, not his: `town-controls.spec.ts:265` "a run steers", the page got to the finger's press late; fix = **#1885** (tests only), MERGED as 7eb951f3 (61 passed, 0/0); main's run on it is going.
Still unread: `tutorial-kit.spec.ts:630` "duel: its card" (once, on #1883).
Waiting on Eric: his Bramble playtest, German/Russian screenshots, his setup page, the "Meet in the middle" question (asked 4 times, don't nag).


**Dec 29, ~05:22Z.** **Bramble's circus look is LIVE** (#1883 merged as 1e8c8f77, admins only); told Eric he can fight him, and asked: strength, song
volume, choppiness. On the way: his waiting honey bubble's frame lay ~10 px over the board on computers (fixed: over his words, off the board);
the town card check went from 8 tests to 2 (GitHub draws a 1920 x 1080 town too slowly).
The run's two retries, neither his (same game code passed both the run before): `battle-tower-shared.spec.ts:404` = the champion's save took back the
test's 6th move and the count waited forever: fixed on my branch (`playTo`), PR next. `tutorial-kit.spec.ts:630` "duel: its card" (two pictures of the
end card differ, phone, once): 76 of 76 passes here on main, 40 slowed: CAUSE UNREAD, watch for it.
Main's full run on 1e8c8f77 is going. Free for work: both helper places (Bramble's helper and reviewer are done).


**Dec 29, ~02:12Z.** Bramble's circus look: PR #1883 (head 66270ce8), full run going; reviewed by session_01JuCWRucGYeJnaUGVP5gNJx (68d23f17), nothing
blocking. Merge when clean, then tell Eric he can fight him (he's impatient: no more pictures first).
**Before Bramble leaves `BOSS_ADMIN_FIRST`:** (1) on a 360 px phone a tower floor with him as the only boss runs "Battle Tower · Floor 12" under the
hearts (`Hud.tsx:160`, `over` should be for his own battles and raids, never the tower); (2) `battle-desktop.test.ts` should pin
`SIDE_FEEL.offBoard` to exactly bramble. Accepted: the title also moves in a raid against him (he stands there too); his "WHO TOUCHED IT?" bubble
over the wild bear's muzzle for 0.7 s; on his end page the champion covers more of your pawn on a win (like Big Boy's).
Known fault, not his: Chandy's @perf at `perf.spec.ts:538` fails on main too in a helper's container.
Languages: main 2e9ba4b7's full run clean (2,275). Waiting for Eric's OK, asked together with the next test question: `briefs/languages-xp-wait.patch.md`.


**Dec 28, ~23:50Z.** Languages LIVE (#1879, main 2e9ba4b7; clean full run 2,275; looked at live in all five, phone and computer). Main 8c0c7f80's run
was clean too. From now on every new English text needs its five translations in the same PR. Asked Eric to look at fitted words on his iPhone.
The languages helper leaves `briefs/languages-xp-wait.patch.md` (a boss end page measured before its XP count: a rare false red; guard list, needs
Eric's OK). Bramble: battle whole in every frame at 360 to 768; other pages running; tower floors with several bosses on a phone draw everyone at
0.58 with him (shared scale, decided). `claude/lang-*` branches can go now (ask before deleting).


**Dec 28, ~23:00Z.** Languages (#1879): fixed head 68ffdcb4, full run going. Its two changed entries in `e2e/languages-places.spec.ts` (a guard's
screens: the test page stops drawing the map in Chess Town and the dungeon before it measures the words): Eric's OK, "it sounds like it's fine, right?"
after it was made clear nothing freezes in the game. Asked the helper to show the guard still catches a fault on both. Merge when green, then ask Eric
to look at fitted words on his iPhone.


**Dec 28, ~22:28Z.** #1882 merged (main 8c0c7f80): the Last Stand test's fix, tests and docs only; `last-stand-gutter.patch.md` is done. Bramble's
helper started the finish (the "never cut off" test first). Languages (#1879) still being fixed by its helper. Open question to Eric: the 1 v 1
"Meet in the middle" result, 2.5 s when the votes differ.


**Dec 28, ~22:00Z.** Eric: "Yea both fine, for bear as long as he's fully showing on the screens, don't want him getting cut off ever
anywhere". Yes to Bramble's circus look with the phone title exception (brief `bramble-circus-finish.md`, same helper), and yes to the Last
Stand test's fix (`last-stand-gutter.patch.md`; the director does it).


**Dec 28, ~21:55Z.** Bramble the circus bear: Eric picked the unicycle over the ball (~21:15Z) and wants a clean wand by default, dipped now
and then (~21:18Z). Pictures sent (stills/bramble-circus 7a6e3f8; code claude/bramble-circus 893aaa8, a mockup). Asked him: the look, and an
exception to his Nov 12 rule (bosses as tall as their bar) on phones, with "BOSS · move 1" moved over his name in his battles. Cost: small,
nothing redrawn; the full list is in the helper's message of 21:50Z: lower arm for capture and sweep, wobble's place in the idle, hunt's room
and timing, phone title and size rules, 2 to 3 px in from the left edge in defeat and wobble, and the new look in town, house, intro, select
stage, portraits, token. Seat floats behind him in "His things again" (told the helper).
New 1 v 1 times: 14 finished games on 5 of the clocks, no fault. Main 039d0caf's full run: 2,269 passed, 1 passed on its retry (the Last
Stand test, cause known: `briefs/last-stand-gutter.patch.md`, waits for Eric's OK since it's a guard test). Not a fault players see.


- **Dec 28 ~21:15Z.** **#1881 (1 v 1 times) MERGED** (039d0caf; 2,270 clean), deploy and main run watched. Eric on Bramble: "just needs more character": party hat, ruffled clown collar, on a unicycle or a beach ball; his story: he escaped the circus with Babur. Mockup helper on `notes/briefs/bramble-circus-looks.md` (branch claude/bramble-circus, stills/bramble-circus). He picks, then the animations.

- **Dec 28 ~20:43Z.** Main 6132e7f8's full run clean (2,270). **#1881 (1 v 1 times) OPEN**, full run on 5ba47c21; quick read (session_01JuCWRvuMyZw3m2p7PTXNsX) found nothing blocking, its three small points are in. Merge on green, then live check. **#1879:** false green explained: the helper's container draws letters without hinting and has extra fonts, GitHub's image doesn't; the guard must be run with GitHub's letters (hinting on, extra fonts hidden). Fixing.

- **Dec 28 ~20:25Z.** **#1880 LIVE** (6132e7f8; measured on the live site: 50 px button); told Eric; main's full run going. **#1879 (languages) RED**: about 20 languages guard tests over shards 2, 3, 15, 16 (texts too long; Chess Town and the dungeon's floor never held still for 15 s, cause unread). The helper's own 86/86 was a false green: it must find out why first, then fix all and push once. Its head then needs a new full run.

- **Dec 28 ~20:00Z.** #1879 (languages) red on one French title ("Les Blancs gagnent par mat" wraps at 390 px in GitHub's browser): its helper shortens it and looks for others at the edge. **#1880** (Eric's giant Home button on an ended 1 v 1, IMG_1220): run going. 1 v 1 times: Eric OK'd ("Seems good") 1+1 / 3+2 / 5+3 / 7+2 / 10+0; helper session_01JuCWRt9ZQbhyWov54NMX3P on `claude/duel-times`. ASKED: build the clearer vote result ("Meet in the middle: 7+2", stills/duel-vote-result) at 2.5 s when the votes differ.

- **Dec 28 ~19:25Z.** Languages: **PR #1879** (5bf29304, full run going; helper session_01JuCWRt3Wn8zXnXHbgzvf3o done). Eric tried the 1 v 1 finisher: "It worked". He thought the time vote doesn't average (Blitz + Rapid gave "Blitz 5+3", so the Blitz box flashed). ASKED, waiting for his answer: switch 1 v 1 times to 1+1 / 3+2 / 5+3 / 10+0 / 10+5 (now 1+1 / 2+1 / 3+2 / 5+3 / 10+5), with a fair-play check of the timing numbers first, and a picture of a clearer vote result (both boxes lit, "Meet in the middle: 5+3") for his OK. Lichess count (833,019 rated games, first hours of Jun, Sep, Oct, Nov 2026): 1+0 27.8%, 3+0 19.9, 10+0 12.5, 5+0 12.3, 3+2 8.6, 2+1 5.9, 5+3 4.4, 10+5 2.0; under 1200: 10+0 21.1, 5+0 17.3, 1+0 14.4, 3+0 12.4, 5+3 8.3, 3+2 8.3.

- **Dec 28 ~16:45Z.** Main 9a5a9ee8's full run clean (2,270). All 200 practice players have a stored champion (97 God King, 103 others), their program is back on the new version, no new server errors. Nothing open on the finishers but Eric's own try; tower and raids are the later part. Languages helper on its checks.

- **Dec 28 ~16:20Z.** 1 v 1 finisher LIVE (9a5a9ee8), Eric told. The practice players' program is ending its games to start again on the new version by itself (36 in a game, none searching); when it has, `SELECT COUNT(*) FROM meta WHERE key LIKE 'resident-champion:%'` should be 200, about half `god-king`. Look when main's full run comes back.

- **Dec 28 ~16:15Z.** #1878 (1 v 1 finisher) MERGED: main 9a5a9ee8 (2,270 passed on the PR; main 0e7d22e7 clean, 2,260). Then: live check, tell Eric, look that practice players have stored champions. Only the languages helper runs (session_01JuCWRt3Wn8zXnXHbgzvf3o).

- **Dec 28 ~15:45Z.** Boss Battle finisher LIVE (0e7d22e7), Eric told. #1878 (1 v 1) at 9ecb0141 (main merged in again), full run going. Languages: the old helper (session_01JuCWRtnGXsfP9u5UEav24e) wants Eric's word in its own chat; its work is pushed (46490a5f), so a FRESH helper goes on with briefs/languages-finish.md (Eric's yes to the director, 15:04Z). The old one stays paused.

- **Dec 28 ~15:50Z.** #1875 (Boss Battle finisher) MERGED: main 0e7d22e7 (2,260 passed on the PR). The 1 v 1 finisher is **PR #1878**, full run going.

- **Dec 28 ~15:20Z.** #1875 at 31c38093 (the guard's wait in), full run going. 1 v 1 finisher ready at 5bf57a71 (guard's 15 s, main merged in): open its PR (pr-body-finisher-1v1.md, full-e2e) as soon as #1875 is merged. Main 4d929241: 19 of 20 shards green, shard 11 sat on a dead machine, re-run. Languages helper going.

- **Dec 28 ~14:25Z. ERIC SAID YES to all three:** the pawn size guard's wait (#1875: its author applies it), ranked-1v1.spec.ts:238's 15 s (1 v 1 finisher: the fixes helper applies it, merges main in; PR after #1875), and the languages helper goes on (session_01JuCWRtnGXsfP9u5UEav24e).

- **Dec 28 ~14:15Z.** #1877 merged: main 4d929241, its full run watched. Nothing else running; all else waits for Eric (three questions).

- **Dec 28 ~14:15Z.** Main 4bfdb87e: 2,249 passed, 1 retry (crate-banner.spec.ts:464: a rolled Smiley Face is named with its expression). Fixed at its cause on claude/gallant-hamilton-laoi45, PR text pr-body-smiley-name.md. Main counts as red until it merges.

- **Dec 28 ~13:30Z.** #1876 (the Rapid names test) merged: main 4bfdb87e, its full run watched. No helper running. All that's left waits for Eric: the pawn size guard's wait (#1875), ranked-1v1.spec.ts:238's 15 s (1 v 1 finisher, 7c1115e5; it conflicts with main in app/test/handbook.test.ts only: merge main in when the PR opens), the languages helper.

- **1 v 1 finisher READY at 7c1115e5 (~13:00Z): reviewed, delta-reviewed, all its tests pass. Next: after #1875 merges and Eric OKs line 238, apply finisher-1v1-guard-wait.patch.md, open the PR (full-e2e).**
- **Dec 28 ~12:55Z.** Delta re-review of the 1 v 1 finisher: fine, two small phone faults left; I fixed both (briefs/finisher-1v1-hold.patch, on fbf9d179; finisher-1v1.spec.ts 10/10 and the phone tests 18/18 over 6 repeats). The fixes helper (session_01JuCWRuVmcsvF7FVk66nu2W) applies and pushes it. After it's live: look that practice players have their stored champions (their program must sign in again).

- **Dec 28 ~11:45Z.** The 1 v 1 finisher's review is back: nothing the game waits for; three fixes with a fresh helper ("1 v 1 finisher, fixes after its review", branch claude/finisher-1v1): practice players' champions stored like their items, a champion file's failed retry never reloads the page, the phone's end page waits only for words in the chat's box. Then a delta re-review by the same reviewer (session_01JuCWRroQgfhv8KUUDRx8ri), then the PR (after #1875 and Eric's OK on line 238).

- **Dec 28 ~11:30Z.** 1 v 1 finisher BUILT: claude/finisher-1v1 0f51c55a (stills looked at: good; no PR yet). Independent review started (briefs/finisher-1v1-review.md). Waits for: #1875 (Eric's OK), Eric's OK on ranked-1v1.spec.ts:238, the review. New English text for the languages: `champions.pick`, the Handbook's champion line. Old flake to fix at its cause: ranked-1v1.spec.ts:747 (names keep one size at Rapid) measures a frame before a resize is drawn.

- **Dec 28 ~11:20Z.** 1 v 1 finisher (claude/finisher-1v1, 833896ba) built, on its stills and PR text. A SECOND guard wait for Eric's OK: `ranked-1v1.spec.ts:238` (the queue-and-vote guard) waits 5 s for the end page, which now comes ~4.3 s after a phone game ends: 15 s. The other four waits in that file aren't in a guard test: the helper edits them. Then: independent review (protocol), PR after #1875.

- **Dec 28 ~10:15Z.** #1875 with the guard's added wait, run locally: "every key size", every boss, phone and computer: 54 passed. Asked Eric (two questions: that wait, the languages helper).

- **Dec 28 ~10:05Z.** **#1875 WAITS FOR ERIC'S OK**: 19 of 20 shards green; `boss-side.spec.ts` (a guard) measures the lose screen while your pawn lies down. Fix = one added wait, briefs/finisher-guard-wait.patch.md. Not worked around in the app on purpose. 1 v 1 clips sent to Eric; the real build started from claude/champion-finisher (brief champion-finisher-1v1-build.md); its PR opens only after #1875 is merged.

- **Dec 28 ~09:45Z.** 07cfeff8 LIVE and told; its main run clean (2,250). **#1875 open** (champion's finisher, Boss Battle win and loss, 50199f65, full run; author session_01JuCWRuqABMjnswuoLj226z done). Next: a 1 v 1 mockup for Eric (brief champion-finisher-1v1.md: on the final board, as its end page has no room), a fresh helper.

- **Dec 28 ~08:58Z.** #1874 MERGED (07cfeff8; 2,250 passed, 0 flaky): tell Eric when live (equal champions, the real % on the opening, Bramble's honey meter). Its new texts still need five translations. Lose-version clips sent to Eric ~08:20Z; the finisher's helper is on the win, every champion and boss, tests; town and dungeon fights included, tower and raids not. Languages helper still stopped, asked Eric. Read main's runs on d0d73788 and 07cfeff8.

- **Dec 28 ~08:20Z.** #1874's review in: no blocker; its finding (a capsule watched again after later buys) fixed and pushed, full run started over. Kept: the Handbook shows exact odds (28.25%), the windows one place (28.3%). Review's session session_01JuCWRuJJnsujTg9hGVYNBg done. Finisher's helper: session_01JuCWRuqABMjnswuoLj226z.

- **Dec 28 ~08:12Z.** Guard helper finished (session_01JuCWRsBTUxJ7Smdi7VUfAx, idle). Its list of other one-time routes is in chat-off-hold.patch.md: none to change. Watch: `scoresheets.spec.ts:33` failed 1 of 3 on the phone in its container (line 54, the Forge button greyed for 5 s; cause unread). Finisher part 1 (boss win + loss end page) handed to a helper; brief champion-finisher.md.

- **Dec 28 ~08:10Z.** d0d73788 LIVE (Bramble's song list by hash checked on the site; Shopkeeper). **The languages helper (session_01JuCWRtnGXsfP9u5UEav24e) was stopped by Eric himself from the app at 07:08:28Z, mid-job, with unpushed work: do NOT restart it until he answers whether he meant to.** Odds reviewer started (#1874).

- **Dec 28 ~08:00Z.** #1872 (song + Shopkeeper) and #1873 (guard tests) MERGED: main d0d73788; tell Eric when live. **#1874 open** (honey meter + equal champions + real odds on the opening; full run; review brief review-champion-odds.md, start the reviewer when a helper slot is free: the guard helper is finishing a small search). Finisher's build brief: notes/briefs/champion-finisher.md; waits for Eric's word on the videos.

- **Dec 28 ~07:56Z.** Finisher mock videos sent to Eric (phone: Ninja, Pearl Turtle, Inferno God Queen; computer: God Queen). The working draft: notes/briefs/finisher-mock.patch.md (applies on champion-odds). Champion odds + honey meter: 60 local browser tests pass; both go on my branch as one PR once #1872 merges; reviewer's brief notes/briefs/review-champion-odds.md. #1873: e2e 77 passed, 0 flaky, `check` still running.

- **Dec 28 ~07:50Z.** Eric (132): champions' finisher GO for the end page's win, the 1 v 1 and the lose version (town button and rare-color finishers later); **champion odds: all champions equal, the opening's % = the odds window's %**. Built on local branch champion-odds (on top of honey-meter); PR text notes/pr-body-champion-odds.md; full lane, needs an independent review. The roll was right (2 million rolls matched the window). Main bbc67e9c's full run clean. #1872: only `unit (2)`'s machine died at checkout, re-run once. #1873 = guard fixes, open. "Chat off" guard: cause proven (`times: 1`), patch waits for Eric's OK.

- **Dec 28 ~07:35Z. Eric's newest:** (a) "why didn't my baboon save my ass" = queen given on move 5; his Nov 2 rule (first five moves) held; he's fine with it, **the rule stays**. (b) Castling after an earlier check is legal; told him. (c) **Honey meter for Bramble**, one minute, honey yellow, under his bar: built, commit 3885b2d2c on local branch `honey-meter` (worktree scratchpad/ginger, on top of #1872's 1040ce0de), goes up as its own PR once #1872 merges; it also fixes `bramble.spec.ts:114` (main's 2 retries on 7adacd74: the flight can show a frame before your turn; harmless). Picture sent. (d) **Champions worth 500 coins:** he leans to a finisher on the end page as its own layer (your champion drops in, attacks the boss, leaves). Ideas sent; next: a mockup clip, phone and computer, before building.
- #1872 (head 1040ce0de) now also carries the song fix, Ginger's test and the 2-day picture cleanup; its first run's 2 failures were two old checks saying the opposite of the new rule: rewritten.
- `claude/guard-fixes` (c83422cb1) read, good; its helper is adding a town of its own to the name tags test and looking into the "chat off" test, then I open the PR.

- **Dec 28, ~07:10Z: Eric fought Bramble with no music; a refresh fixed it. CAUSE FOUND and fixed** (local branch `ginger-fix`, goes with Ginger's test and the 2-day cleanup in the next PR once #1872 is in):
  right after a deploy the old service worker answered `music/themes.json` with its own list, without Bramble. Now asked for by its hash. Replayed in a real browser both ways.
- **Dec 28, 07:06Z: languages:** test line in, main merged, both cards green in five languages (`claude/languages-in` 251a0442156b5240b5d36d96874c56e09a60371c). Its helper now translates the 49 new or reworded
  texts (`lang-gap-2026-12-28.md`); the tutorials' 305 lines wait for Eric. Then its PR, whole suite.
- **Dec 28, ~07:00Z: ERIC'S YES (message 125, "yea do whatever you gotta do") to the question asked in chat: fix the five guard tests, and stills kept 2 days, not 7.** Only that; nothing else on his page.
  - Name tags, Squads replay, town chat typing: session_01JuCWRsBTUxJ7Smdi7VUfAx, branch `claude/guard-fixes`. Languages' line + main merged in + a count of untranslated texts: session_01JuCWRtnGXsfP9u5UEav24e.
  - Ginger's Freeze and the 2-day cleanup: mine, local branch `ginger-fix` (scratchpad/ginger), PR'd from my branch once #1872 is in.
- **Dec 28, ~06:57Z: #1872 OPEN (draft, mine, `claude/gallant-hamilton-laoi45` edd9dcda):** the Shopkeeper clear of the town's chat on a computer (15 of 18 shops had him covered at 1536x730; now none
  at six windows). Whole suite. Merge on its own green. **#1871 is LIVE** (bbc67e9c; site looked at). Main's runs on 7adacd74 and bbc67e9c being read.
- **Dec 28, 06:44Z: #1871 (drawings off the first download) MERGED = main bbc67e9cda29da4b37958941efa14831f2cd8b5e** (115 passed, 0 flaky). Going live. **Bramble's house is LIVE** (9777c0ce,
  site looked at; told Eric). Main's run on 7adacd74 going, then one on bbc67e9c covers both merges.
- **Next, by the director:** on a computer the chat covers the Shopkeeper as you walk in: measuring all shops at six windows (scratchpad `keep/`). The phone's fix is `lowerView`
  (ShopRoom.tsx) with `SHOP_FEEL.keeperClear`; the same for a computer is the likely fix. Put the `match-load.ts` line and `areas.json`'s line break in the same PR.
- **Dec 28, 06:40Z: #1869 (Bramble's Honey Tree) MERGED = main 9777c0ce7295326a3e480d28c0f64791447da027** (2,245 passed, 0 failed, 0 flaky; delta re-review clean). Going live; then tell Eric
  (admins only: house, crate, token, ride). Main's run on 7adacd74 going; 9777c0ce's waits behind it.
- **Dec 28, 06:34Z: #1870 MERGED = main 7adacd74abd54e29d613c2d6f35f34590e86882e** (full runs on 20 machines; its own run 2,242/0/0, slowest machine 27 minutes, 28 in all). A full run is
  whole when `flaky.sh` shows **20** artifacts now, not 15 (runs of branches without this merge still show 15). Main's run on it is going. My branch is restarted from it.
- **Dec 28, 06:31Z: #1871** (drawings off the first download, claude/boss-art-first-download ae8c72845aa6a2bec2ccfef18d9437459958b375; read by the director; 4.2% smaller). Merge on
  green. Leftover for the next PR that runs everything: `match-load.ts` leaves `effects/recluse.ts` out of its pieces and its comment is out of date (one line).
- **Dec 28, 06:15Z: #1869's delta re-review is clean** (c2b33031). Only its run is left.
- **Dec 28, 06:10Z: #1869's fix round is up at 81c1c889d1be24f24e5f43ffd8bd65115613ef59** (read by the director; town looked at in all 8 sizes, sign and door clear; pictures sent to
  Eric). Full run going; delta re-review with session_01JuCWRtpe9jUE5V3yCVbZnt. Clean run + clean delta = merge. Nit for a later push: one missing line break in `e2e/areas.json`.
- **Dec 28, 06:04Z: main 1e80c82b is green** after the one re-run (2,242 passed, 0 failed, 0 flaky).
- **Dec 28, 06:06Z:** the drawings helper runs (session_01JuCWRskijQ5KaGsawQkjga). #1870 has the full-e2e label: its run on 4bb93ba1 is the proof of 20 machines.
- **Dec 28, 06:15Z: bloat sweep done** (`pipeline-audit-2026-12-28.md`, 8cf3c098; its session archived). Quick wins done: full runs on 20 machines (#1870,
  4bb93ba16d2e05e370b87d5e46934eadc1d81cd4) and this file split. Helper job: `briefs/boss-art-first-download.md`. Asked Eric in chat: the guard fixes (the four, plus
  boss-powers:158's fixed starting position) and stills kept 2 days instead of 7 (the repo is 3.1 GB). `town-chat.spec.ts:868`'s cause is still unknown.
- **#1869's run on fb7d193f3:** one real failure, `profile.spec.ts:467` counts 42 rides, now 44 (Honey Wand + its colorway); in the builder's fix round.
- **Bloat sweep running** (scheduled; session_01JuCWRtrVGfpNd86wXqwPtF, since 05:49Z, read-only, writes notes/pipeline-audit-2026-12-28.md). When it reports: do the quick wins, queue the rest, a short summary to Eric. Slots: it + #1869's builder = 2. Reviewer of #1869 done.
- **#1869's review (05:39Z): no must fix.** The builder fixes: the bee's lines that can't show (removed), Bramble's rest square off his sign, one challenge check, the ride's description. He messages the sha before pushing; first read the run on fb7d193f3.
- **main's run on 1e80c82b (color preview): 2,241 passed, 1 failed: `town-tags.spec.ts:86`, both tries, at line 155 ("Guest 13 keeps its tag in Everyone"): the known one, a guest of another test in the same town left between two looks; not the color preview's.** Failed part re-run once (~05:35Z). The fix waits for Eric's yes (his page, the four tests; session_01JuCWRsBTUxJ7Smdi7VUfAx); asked again in chat since it turned main red.
- main's run on 87ae951e (Bramble's battle): clean, 2,242 passed, 0 flaky. 1e80c82b's still running.
- **Bramble's Honey Tree: PR #1869** (claude/bramble-house fb7d193f3bca4134fa9f7b4a4a2b15ce04ff929c, full-e2e; builder session_01JuCWRvospAjV9cmi9JgzrK; reviewer session_01JuCWRtpe9jUE5V3yCVbZnt since 05:11Z, `briefs/bramble-house-review.md`, answers on review/bramble-house). Pictures sent to Eric ~05:13Z Dec 28; all size sheets looked at. Left: on a computer the town's chat box covers the Shopkeeper as you walk into a shop (Babur's and Moo & Moon's on main too): a small fix of its own.
- **#1868 (every color can be previewed) MERGED ~04:39Z Dec 28 = main 1e80c82b45a66718ba8cd31323347022dc8d3c6f** (285 passed, 0 flaky). **LIVE, told Eric.** Main's run on 87ae951e still going; read both.
- **#1867 (Bramble's battle) MERGED ~04:19Z Dec 28 = main 87ae951e78037c58c379ce8766689c326bf96cf3** (2,242 passed, 0 failed, 0 flaky). **LIVE ~04:25Z, told Eric (Boss Battle, his tile, admin account).** Read main's run. **#1868 (color preview, e390a4209)** in CI.
- **Eric's message 123 (~03:50Z Dec 28): every champion color can be tapped in the Shop's preview, "Unowned" greyed where Use is.** Director builds it on claude/gallant-hamilton-laoi45. The locker stays (a tap there wears). New text key `champions.unowned` for the languages.
- **Eric PICKED (message 124, ~04:00Z Dec 28): home A the hollow tree, clerk 1 the bee, ride A the handle.** Builder session_01JuCWRvospAjV9cmi9JgzrK (04:11Z). Build: `briefs/bramble-home-build.md`, branch claude/bramble-house (full lane, needs a review). He wants to fight Bramble with his song as soon as it's live: tell him how at once.
- **#1867 fixed at 35d5204fe9d7f36a3fd206167b187ecdde1b87d5** (`bossOnScreen`: live until his move is in, then held, with the trigger and the Crystal Ball carried over; read by me, good). Run under way; merge on green (boss-powers:158 is known). The run before it: 2,240 passed, only grex:451 failed.
- **#1867 red: grex.spec.ts:451** (real, ours: `SoloMatch.boss` frozen for the boss's whole thinking, so the admin's trigger pressed then doesn't show). Author told to hold the view only once his move is in; he messages before pushing; rest of the run being read.
- **Bramble's home: looks done and SENT TO ERIC ~03:18Z Dec 28** (stills/bramble-home 7101910a; code claude/bramble-home 67ac9c97, scripts/boss-art/bramble-home/). My pick: C the honey jar, "Bramble's Honey Jar", clerk 1 the bee, lot Meadow Street columns 45-48 row 8. **Waits for his pick**, then a build brief (home, shop, crate, token; the ride too once he says A or B).
- **#1867's fix round read by me: good**, ecfd1cea1c9b40ddeee51f8bba89c9df41f7dcb0, run under way; merge on green. **Bramble's home, looks only** (`notes/briefs/bramble-home-looks.md`): helper session_01JuCWRutW6pi15b8Jyyt6UF, branch claude/bramble-home, stills/bramble-home; Eric picks. Small, later: a solo reload during Chandy's first lock or the Stranger's finisher may skip the wait (older).
- **#1867's review back (FIX FIRST, two small ones):** a word cut at 320 px, reduced motion lost on the move list's fade. His author session_01JuCWRrUrxr5H9TxXJkKE1Z fixes them with the three stale comments and puts my tower banter in the same push. Reviewer done. Then: a short look at the delta by me, green run, merge.
- **Bramble: PR #1867** (6e3cc590a), review session_01JuCWRvF1PsvkYKQvUiiFkK running, clips with his song sent to Eric. **Tower banter written by me** for Bramble AND Timber, Dash, Don Dough, Chandy, Birdie, both ways with every boss (400 lines, `notes/tower-banter-new.mjs`, checked for the phone's box): goes into `characters/tower-banter.ts` as a light PR after #1867, so any of them can open.
- **Bramble's wiring DONE** at 6e3cc590aa9e3e12822582643c2fb586717f5819 (sheets and clips looked at: fine): PR being opened, one quick review + layout gate next (`notes/briefs/bramble-review.md`). `banners.test.ts` (guard) only gains him: my call, no question for Eric. main a4646b01e clean, 2,224. On a slowed phone single frames near 250 ms at the change of turn: ask Eric how the hunt feels on his iPhone.
- **#1866 (town chat recorder) MERGED = main a4646b01e78bcaff91715de250247e6187f31cbe** (test only). Bramble's helper told to add him to king-attack.test.ts:76's list. Only Bramble runs; one place free.
- **Town chat flake (:868): cause not found in the hour; a recorder goes in** (claude/town-chat-on-lines 7696110381f9e4c601b591502686b249820fbac7, PR just opened, test only). Next time it fails, read the recorder: "asked … town=0" then "failed … TimeoutError" = keep the test's route to its end. Its helper is done.
- **Bramble's song** (Eric's, from the music window session_01JuCWRrRhDVjNQBvy3VtGvu): #1865 (draft, base claude/bear-boss, 9df73c2eb179782e6124efb56555f044b0b54e78). His helper merges it into bear-boss; #1865 closes by itself. main's run on d8486e49 clean: 2,224, 0 flaky, so main is green.
- Bramble's helper also fixes a shared, older fault in the same job (own commit): a boss's coming move shows in the move list while his moment still plays. Town chat's helper (session_01JuCWRtYXnFiJQnXHM3Cyim): not reproduced in 186 tries; sent it shard 11's log.
- **main's run on 536bdc13 (Bramble's rules): 1 flaky, town-chat.spec.ts:868** (chat turned on, none of the lines said before came; not Bramble's). Helper on `briefs/flake-town-chat-868.md`, branch claude/town-chat-on-lines. main counts as red until d8486e49's run is clean or this is fixed.
- **#1863 LIVE** (told Eric: hunchess.com/?scene=free-crate). **Bramble's first battle clips** (stills/bramble-wired a8e69c80510d6a6e34c3c9211bd7a00f03e24c33) sent to Eric ~00:32Z Dec 28; five points sent to his helper (move list fades to blank at the catch; his answer listed early; speech box over the bubble; left edge; bubbles during the comb).
- **#1863 MERGED ~00:15Z Dec 28 = main d8486e49a61f7a4f615765f00aa0bcaddcb0c0ee** (476 passed, 0 flaky). When live: tell Eric to open a tutorial crate on his iPhone. Only Bramble's wiring runs; one place free.
- **#1863 (tutorial crate waits until it can be drawn)** head 265338c7d98489bb3b4d01f663a712d77ef82abf, open since ~23:52Z; I read the code and the sheets: fine; before/after picture and phone clip sent to Eric. Waits for its run, then merge. Its helper session_01JuCWRsqVEM7273x8kdQFhh is done (one place free). #1862 is live (536bdc13).
- **#1862 (Bramble's rules) MERGED ~23:46Z = main 536bdc13f4496c9575309ec0073391fadd02702f** (2,220 passed, 0 flaky). main's run on e3f16fae6 (Turtle) clean, 2,220. Running: **Bramble's wiring** session_01JuCWRrUrxr5H9TxXJkKE1Z (claude/bear-boss, `briefs/bramble-wiring.md`), **tutorial crate start** session_01JuCWRsqVEM7273x8kdQFhh (claude/tutorial-crate-start). Both places taken. Eric still to pick ride A or B; his song comes under `bramble`.
- **Eric (~23:20Z): the tutorial crate's opening is glitchy** (the beam alone, no card, iPhone): helper on `notes/briefs/tutorial-crate-start.md`, branch claude/tutorial-crate-start. He's making Bramble's song; told him he fits the Battle Tower (left: comb vs others' walls, banter, opening him to players).
- **#1862 (Bramble's rules) at 7f6a931b9219a3eca8310830a9f49992d55f51d5: the reviewer says MERGE**; waits for its green run. Then start `notes/briefs/bramble-wiring.md` with a fresh helper on claude/bear-boss.
- **Turtle LIVE** (#1861 merged = main e3f16fae6cd372ffd80ffd848cdb22a9b57ef80a, 2,220 passed; the live Handbook names all 8). Told Eric ~23:00Z. Main's own run being watched. His helpers are done and free (sessions ...DMv1, ...r5dS, reviewer ...TVYP).
- **#1862 reviewed: MERGE AFTER FIXES** (reviewer session_01JuCWRrMCMT9dSYfBzPSFJY). With the author (session_01JuCWRvqMd3Gw5ZKW4dRswL): the Last Stand's audit row (check was red), always a move off the comb on all 4 turns, a sealed piece let go after 2 turns, small ones. Then the reviewer reads the delta, clean run, merge.
- **Bramble's rules done** (session_01JuCWRvqMd3Gw5ZKW4dRswL, claude/bramble-rules be60d6f2f621f4b8c091aca372c462004761ed97): PR opened, one quick review (`notes/briefs/bramble-rules-review.md`). Crowd score 0.04 (target 0.08+; Birdie and Chandy 0.02): shipped as is to admins first, Eric's playtest decides (director's call). landPct 20 = 1.56 pawns a battle. After it merges: wiring on claude/bear-boss with main merged in (no PR open there), lines `notes/bramble-lines.md`, ride waits for Eric's A or B.
- **#1861's fixes in** (b91fa04db396788bdfeab2887d884f71b1d6b73d; the reviewer said MERGE to the delta, last commit only a test I read): merge on a clean full run, then tell Eric. Bramble's lines written: `notes/bramble-lines.md`.
- **#1861's review done: MERGE AFTER FIXES** (an open old page would buy at the old seven's odds; one untrue line; nits). Fixes: `notes/briefs/turtle-fixes.md`, a fresh helper on the same branch; then the same reviewer (session_01JuCWRrMGpF6wfbwQAWTVYP) reads only the delta.
- **Turtle: PR #1861 open** (draft, full-e2e, head 6291f148bc0c9170df34a2a2cbc79268518a4282); all 13 size sheets looked at by the director, fine. **Reviewer: session_01JuCWRrMGpF6wfbwQAWTVYP** (started 21:38Z). Merge after its findings and a clean run, then tell Eric he's on sale. Helpers running: the reviewer and Bramble's rules.
- **Bramble's art done** (session_01JuCWRvCPNeVQPxQr6hJ4XH; claude/bear-boss ab353193d, no PR: goes in with his wiring; the full typecheck and all art tests need a rerun on the final code). Ride sheet sent to Eric ~21:35Z: **A (handle) or B (ring; my pick)?** **His rules started 21:29Z: session_01JuCWRvqMd3Gw5ZKW4dRswL**, branch claude/bramble-rules. After the rules: his lines (I write them), wiring, ride and crate, admins first.
- **Bramble's bubbles clip (~20:50Z) and ultimate clips (~21:10Z) sent to Eric.** With his helper: the wild bear cut by the phone's left edge, where he stands for each square, look round cut; then the ride (A or B). `turtle-review.md` is ready for a fresh reviewer.
- **Turtle's mockup approved by the director and sent to Eric (~20:45Z)**; asked for softer fighting brows and one line; he goes in READY_CHAMPIONS in the same PR. Next from him: PR text and sha, then PR (full-e2e) and a fresh reviewer. **Bramble's still sent to Eric (~20:33Z)**; lid off the jar; clip next.
- **Eric picked (~20:00Z): turtle 1 (castle), bear 3 (shaggy) with bear 2's glass jar and blue wand; the bear's ride is his honey-dipped bubble wand you sit on.** Fresh helpers (the looks ones carried 270k tokens): briefs `turtle-build.md`, `bear-animations.md`. Turtle: session_01JuCWRtSPwbCzCdXYkTDMv1 (20:04Z). Bear: session_01JuCWRvCPNeVQPxQr6hJ4XH (20:04Z). That's both helper places. The bear's name: **Bramble**. His ultimate is Eric's (~20:20Z): `notes/designs-bramble.md`; bubbles settled (~20:30Z). `bramble-rules.md` is ready: start it when the Turtle or the bear helper is done (two at a time).
- **#1860 LIVE** (version af1362b6, checked 10:47Z; Eric told where to tap). Main's full run: 2,214 passed, 0 flaky (11:21Z). No helper is running; nothing in flight. Waiting on Eric: bear, turtle, his list.
- **#1860 MERGED = main af1362b6393344744d8eefe8f90bc804de041f41** (2,214 passed, 0 flaky). Deploy and main's run watched. Then tell Eric where to tap (Shop > Crates tab > bottom > "Snowman champion"). Snowman's author and reviewer are done. Still waiting on Eric: which bear, which turtle.
- **#1860 now 8731182df**: the review's six, plus a real fault its red test found (a paid champion's opening vanished when the row of champions grew: ChampionsTab rebuilt itself). Delta read by the director: ChampionsTab's effect and cleanup, snowWon, the hold's text, wonLine: good. Merge on its green full run.
- **#1860 reviewed (session_01JuCWRrqjLMccVsM6aVcukU, done): MERGE AFTER FIXES.** Fix round of six with its author since 09:22Z (permissions rows, note, hold's text, two maze texts/timing, one "…"). Live records: nobody has won the golden present yet, no match started.
- **#1860 (Snowman champion, 7a5430447, full-e2e) opened 09:1xZ**; stills checked by me at all 8 sizes (won, tab, admin, strike). Independent review started (notes/briefs/snowman-champion-review.md; session "Review: Snowman champion"). Its fixes go to session_01JuCWRubwTHGhrPxsff9Sji. When live: tell Eric Shop > Crates tab > bottom > "Snowman champion".
- **Snowman champion's mockup sent to Eric (~08:27Z)**, stills/champion-snowman; helper carries on (prize, Champions tab, admin button). Asked it to bring the overhead snowball down (covers the » button on phones, hides behind his bubble on computers) and keep his lights in the arms-folded frame. Next from it: PR text and a branch ready for an independent review (full lane).
- **Turtle's three looks sent to Eric (~08:12Z)**, stills/champion-turtle 633dabb2: 1 castle turtle (my pick), 2 racer (shrink the 64 if he picks it: its chromas read weakest), 3 old camper. All talk plain English like the Bunny. Waits for his pick; then session_01JuCWRtqr5cQDeGFp4yxfRb builds him (full champion recipe, brief champions-1 to -4).
- **Bear's three looks sent to Eric (~08:10Z)**, stills/bear-boss d4d8bc07: 1 big old grizzly, 2 young bear, 3 shaggy bear; any bubble goes with any bear; names Big Dipper, Bramble, Drizzle, Clover, Mead. Waits for his pick; then session_01JuCWRs8JyywWQ7yNJL7s5K animates. **Snowman champion started 08:06Z: session_01JuCWRubwTHGhrPxsff9Sji.**
- **Eric, ~07:50Z:** wants one list of what's left for him. His setup page (doc 6bf18ad1) is rebuilt at rev 36: "Do these two first" (public pages, live-mode Stripe settings), "Tick for yes" (ten yes/no, five pictures), "Try these in the game" (six), then opening day (the live keys are now a step there). A tick under "Tick for yes" is his yes, once he says in chat he's done; the four guard tests there = name tags, Squads replay, town chat typing, languages' one line. The word-cut ideas A to E and the 18 visible changes aren't on it.
- **Eric, Dec 27 ~07:20Z (three new figures; notes/briefs/eric-dec27-new-figures.md):** bear boss session_01JuCWRs8JyywWQ7yNJL7s5K (claude/bear-boss) and turtle champion session_01JuCWRtqr5cQDeGFp4yxfRb (claude/champion-turtle) started 07:53Z, looks first, Eric picks one of three each. Snowman champion (notes/briefs/snowman-champion.md) starts when one of them hands in.
- **Dec 27 07:11Z:** #1858 LIVE (3efde99a6), Eric told; main's run on it: 2,204 passed, 0 flaky. Nothing running. Still his: the five public pages' Bypass (/terms still 302 at 06:35Z), and the open questions.
- **Dec 27 06:32Z:** #1858 (a free crate after each tutorial) MERGED 3efde99a6; PR 2,204 passed, 0 flaky; going live. Main's run on f8da28752 was clean (2,194 passed, 0 flaky). No helper is running; #1846 has no conflicts.
- **Dec 27 05:56Z:** #1858 at 39c3305b2: the odds window and button are gone (I read that commit; pictures sent to Eric). Full run going; 0 flaky -> fits.sh -> merge.
- **Dec 27 05:43Z:** #1859 (two shaky tests) MERGED f8da28752; PR 92 passed, 0 flaky; its main run is going. #1858's delta review is CLEAN at 51a9b725e; its author is deleting the odds window (not yet reviewed: I read that commit myself), then the full run, then merge.
- **Message 111 (~05:33Z Dec 27):** "You don't even need this ... notification, period ... just get rid of it completely. When they go to the locker, it's like they can see it later." The odds box AND its "Show odds" button come out of the tutorials list; one short line stays in the Handbook. Author told; reviewer told to skip it.
- **Message 110 (~05:27Z Dec 27), on the free crate odds box:** "You don't need to say all this ... I'm talking about the blue. Like it's baby steps ... a sentence at most ... slowly introduce more and more." The box becomes one sentence: "You get a random series or boss crate, each equally likely." Author told; the rest goes in the Handbook, short. Applies to every box from now on (memory note sent; add to RULES).
- **Dec 27 05:32Z:** main's full run on 116c2adb6: 2,192 passed, 0 failed, **2 flaky** (Folio's intro with WebGL off; quests' reward card). Both read, reproduced and fixed as tests: PR #1859 (b4e3242c8, targeted). Main counts as red, so only #1859 merges until it's in.
- **Dec 27, 04:56Z.** #1849 LIVE (116c2adb6; PR 2,194 passed, 0 flaky). #1858's review (session_01JuCWRs4NLasiwYqPhYDjaw, done): don't merge yet. Two bugs (an opened crate covers a 1 v 1 that starts; a dead screen if the crate's file fails to load), three should-fix, nits: all sent to session_01JuCWRtPgxwntCTeaeKiqLb. Its first run canceled. After the fixes: a delta review by the same reviewer, then a full run.
- **Dec 27, 04:42Z.** #1857 LIVE (5fdd5ae89; main run 2,192 passed, 0 flaky). #1849's run on a2ecc950f had one retry, `moo.spec.ts:270`, from this PR's own test fix (it read a frame before any was recorded): fixed, 6 of 6 here, new head 7288b4f2f running. **#1858** free crates after each tutorial (7a16a9bbf, full-e2e), review by session_01JuCWRs4NLasiwYqPhYDjaw (brief `tutorial-crates-review.md`); fixes go back to session_01JuCWRtPgxwntCTeaeKiqLb. Nit for its fix round: the odds window's lines are part centered, part left.
- **Dec 27, 03:30Z.** #1856 live, its main run clean (2,190 passed, 0 flaky). Eric's four messages tonight:
  - "it should explain, that your rank is determined not by the outcome of the game": **#1857** (`claude/crowd-rank-example`, 1f05891a, helper session_01JuCWRrgMmEEB3LzibfNRij, done). Pictures sent to him. Merge on its own green.
  - "Color popup should depend on what your mode is like light or dark mode right?": **#1849** at a2ecc950f: white in light mode, black and gold in dark. Answered yes; merge on its own green. Raids get the same pop-up later if he likes it.
  - "add a free crate with a non trade item after doing EACH part": `claude/tutorial-crates`, helper session_01JuCWRtPgxwntCTeaeKiqLb, brief `tutorial-crates.md`. Full lane: independent review after it. Mockups go to Eric.
- **OPEN:** #1849 (his color, asked again ~00:40Z), #1846 (opening day), #1679 (his yes). No helper is running.
- **MERGED (01:30Z):** #1856 (70cb1c6ba): Invite waits for your 50 v 50 party, the narrator leaves late buttons, five shaky checks fixed at their cause.
- Main's runs on dca7a15eb (2,185) and eec7f632a (2,189) were clean.
- **MERGED (Dec 27, 00:26Z):** #1854 the Welcome Chest's prizes (664ff94b2) and #1855 the anti-cheat scene (eec7f632a; its one retry was
  town.spec.ts:923, a short wave missed by a slow machine, added to the shaky tests' helper). Main's run on a49d467dd was clean (2,183).
  Read main's runs on dca7a15eb and eec7f632a.
- **Main's run on 8a50b3996 had three retries**, causes not read yet: friends.spec.ts:739, tutorial-box crowd `line` at 1024 x 768,
  hidden-boss-room.spec.ts:219. Helper session_01JuCWRsv5oEHwRJ6FtFfc1b, `claude/shaky-dec26`, brief `notes/briefs/shaky-dec26.md`.
- **MERGED and live (Dec 26 evening):** #1851 dungeon simple walk (8a50b3996), #1853 the tutorials' kit three (a49d467dd), #1852 evening notes
  (dca7a15eb).
- **#1850** (50 v 50 tutorial: normal start, the whole scoreboard): MERGED as e19fe5d40 (2,173 passed; one retry, boss-powers:158, the known no-move position). Its helper is done. Three more
  things it could mention (brilliant finds, "not counted · opening", leaving early): ask Eric after he's played it.
- **21:12Z Dec 26, Eric's messages 101-105.** 101 (Hollow's music in the boss tutorial, a line about songs): the kit helper. 102 (the triangle in the
  champion's menu), 103 (feet on one line; no champion taps in the Stranger's storm; the Handbook tells of a boss only once unlocked) and 104
  (Hide puzzles takes the whole area away, on the account): BUILT, in `briefs/evening-notes.patch.md` with the little boards and the words;
  tests green locally; the next free helper place reviews and pushes it (`briefs/evening-notes.md`, PR text `pr-body-evening-notes.md`).
  Pictures sent. 105 (the dungeon's simple way): session_01JuCWRuGh4E9TWfwoF2nZ9P on `claude/dungeon-simple-walk`; its blocked tiles' pictures sent.
- **Bans in what players read (Eric, Dec 26):** no line about a person reviewing a case before a ban on the front page, in the Handbook's Chess first or the tutorial; "It acts on obvious cheaters by itself, without waiting." instead. The terms and privacy policy stay as they are.
- **50 v 50 tutorial, more (Eric, Dec 26):** explain the whole list (where you are, who's around you), a move that visibly moves you up, a player on a streak and the little extra it pays, and nothing left unexplained. Sent to the helper already on that part (session_01JuCWRroinGcdD7KEJVDZx2, `claude/tutorial-crowd-normal`).
- **Two jobs wait for a helper's place (two at once):** `notes/briefs/tutorial-chest-prizes.md` (a random champion and one Legendary or Mythic item for sure in the Welcome Chest; full lane) and `notes/briefs/tutorial-anticheat-scene.md` (the 1 v 1 tutorial steps away to show an example case; mockup first; only lines that are true; Eric agreed to "acts on obvious cheaters by itself" on Dec 26, with no line about a person reviewing bans).
- **Eric's tutorial notes, Dec 26 evening (messages 90 to 96).** Built by the director in one PR, waiting for a free branch: the little Squads boards no longer overlap (real Squads too), the 1 v 1 vote is Rapid against Bullet and lands on Blitz 3+2, and "your champion" replaces "the God King" in the tutorials, the tower, the dock, the Handbook and the seal's lines (his name stays where he himself or an item named after him is meant). The "you can switch champions" line went to the kit helper.
- **Dec 26, Eric played the tutorials ("they're great so far"), messages 87 to 89.** Two helpers (the limit): **`tutorial-kit-three`** (gold edge and darker background; a line before Lights Out; Save & exit beside Skip, with "Continue" in the list; your own pawn from the first moment, which changes his Dec 23 "blank pawn") and **`tutorial-crowd-normal`** (the 50 v 50's tutorial starts from the normal position; the real game's vote stays). Briefs in notes/briefs/. Tutorials are still admin-only.
- **Dec 26, 07:37Z: #1849 READY at 3dfb448aa (2,176 passed, 0, 0; clean). Waits only for Eric's color:** 1 = merge as it is; 2 or his own = the .reward-home colors, then the PR's run. Main on 3155638ec is green after the one re-run (2,174, 0, 0).
- **Dec 26, 06:54Z:** main's run on 3155638ec: 2,173 passed, 1 failed = tower-party.spec.ts:643 (walk), the test's own race on a slow machine (recording read); its one re-run is on; fixed in #1849 (head now 3dfb448aabf7764a122126c6f30a8a1b5e2d8407, run going). #1849's run on 7af067a02 was clean (2,176, 0, 0). Still waits for Eric's color.
- **Dec 26, 06:10Z: #1848 (the second walk's six fixes) MERGED = 3155638ec, LIVE, looked at.** Its one retry, moo.spec.ts:270, was the test's own fault: its player moved before a late-drawing page had shown all five beams (reproduced; fixed in #1849). **#1849 (DRAFT, 7af067a02): the cut player's pop-up**, white with home's gold button, when they left, kept a week; looked at in 10 window sizes, light and dark, fullest reward. WAITS FOR ERIC'S COLOR (1 white, 2 black and gold: CSS only, .reward-home). Helper archived. notes/briefs/cut-player-rewards.patch.md is now on the branch.
- **Dec 26, 05:52Z: Eric OK'd the cut player's pop-up, not blue, with when they left, for someone back a day later.** His color was lost in the voice note: asked white (1, built) or black and gold (2). My commit on top of 4ff81c79d is saved as notes/briefs/cut-player-rewards.patch.md; it goes on my branch once #1848 is in. Added English key: results.cutLeft.
- **Dec 26, 05:38Z: cut player's rewards BUILT, diff and sheet read: PR head 4ff81c79d on claude/cut-player-rewards (its tip only adds stills). WAITS FOR ERIC'S YES** (pictures sent). Yes → once #1848 is in, restart my branch from main, merge 4ff81c79d, PR (targeted; body in the helper's message, session_01JuCWRv8K4XLn5WW7Y5wpge). New English keys: match.exitOutCrowd, results.cutTitle, cutPlace, cutEarned, cutEarnedXp, cutEarnedCoins. Same gap, not built: a raid's fallen player who leaves; Squads smaller.
- **Dec 26, 05:15Z: #1848** the second walk's six fixes, on my own branch at 8756b4e98 (diff and sheets read; whole suite runs). English keys changed: `vote.scoreSame`, `friends.noneYet` (the languages helper redoes them). Next: notes/briefs/cut-player-rewards.md; ERIC SEES IT FIRST.
- **Dec 26, 04:44Z: second walk DONE** (stills/second-walk 4acf1e29c): every match reached its end page; 11 findings. Fixes → notes/briefs/second-walk-fixes.md (halved score unsaid, AVG after a cut, Squads bot seat, ELO into BANK, tour bubble, party with no friends). LEFT: "early tester" (Eric, Nov 6), guest page words (Eric, Dec 14). LATER: an Auto Chess bot game is lost on a reload (lives in the page, nothing earned); Auto Chess explains nothing until the tutorials are on; rewards untold to a cut player who leaves (being looked into).
- **Dec 26, 04:13Z: main e74529c3e (#1847) LIVE and looked at (invite page at 320, 360, 390, 440, 1886); its full run: 2,174 passed, 0 flaky.** Only the second walk is at work.
- **Dec 26, 03:36Z: #1847 MERGED** (e74529c3e; 802 passed, 0 flaky after the slow machine's part ran again). Second walk at work: session_01JuCWRsc1MVZ6GH8xQp8rpF. Rehearsal helper archived; first-day helper archived.
- **Second new-player walk** starting: notes/briefs/second-walk.md (look only).
- **Dec 26, 03:34Z: #1846 (opening switches, DRAFT): full run clean, 2,169 passed, 0 flaky**; only the on-purpose RESIDENTS_PLAY unit test is red. Main's run on eeafe9db6: 2,169 passed, 0 flaky. #1847: 14 of 15 parts passed (775); shard 3's machine was too slow to build (cut at 2 min, no test ran), re-running once.
- **Dec 26, 03:01Z: #1847 claude/first-day-fixes (89d774221)**: diff read, every sheet cell looked at, fits main; targeted lane, waits for its run. Its helper session_01JuCWRvgbmnVJ5Cxmajm39J stays until it's in.
- **Dec 26, 02:53Z: #1846 (DRAFT, claude/opening-day at 528731454) is the opening switches' full run. NEVER merge before Eric's go that day.** `check` is red on purpose (RESIDENTS_PLAY waits for his answer).
- **Dec 26, 02:49Z: #1845 MERGED** (eeafe9db6; 2,169 passed, 0 flaky). Main's run of ab7947e13: 2,168 passed, 1 retry = the known town-tags.spec.ts:86 (:155, "Bishop Bo (bot) keeps its tag in Everyone": he walks past the phone's edge between two readings; cause proved Dec 23, its guard fix waits for Eric's yes). Not #1844's, so merging goes on.
  First-day fixes at work: session_01JuCWRvgbmnVJ5Cxmajm39J. The rehearsal helper now merges main into claude/opening-day for the draft PR's full run.
- **Dec 26, 02:32Z: #1844 is live and looked at** (residents playing, heartbeat fresh, no errors). The new-player walk is done: sign-up to a finished first match works on phone and computer. Three fixes go to a fresh helper (`notes/briefs/first-day-fixes.md`, claude/first-day-fixes): the invite link's sign-up form runs off phones, the tour opens over "Join lobby", quests open over "Play with friends".
  Not checked by the walk: Google sign-in, the emailed link, a full 50 v 50 / Squads / Auto Chess match as a new account. The tour's first card says "Tap here to start a match." while PLAY is gray until a mode is picked: Eric's own words, left.
- **Dec 26, 02:14Z: #1844 MERGED** (ab7947e13; 2,169 passed, 0 flaky). Nothing changes until `RESIDENTS_PLAY` is "0". #1845 took main in (head d3cb46463; launch-flags.test.ts is main's): a fresh full run, in place of the shard re-run. Once it's in, tell the rehearsal helper.
- **Dec 26, 02:08Z:** #1845's full run: 2,168 passed, 0 failed, 1 retry: `global-chat.spec.ts:72` (desktop), its `ann.reload()` said net::ERR_ABORTED with the old page still up and whole. Not this PR's (no chat or loading code). Not seen before. Tried here, none dropped: 66 reloads just as the service worker installs and takes over (Chrome 159; CI has 141).
  Cause NOT known; if it returns, take the trace of the FIRST try. The one re-run of shard 9 is going. #1844 is at 447b5e6ab (test and docs fixes after its delta read; watcher bi9ws17pi).
- **Dec 26, 01:31Z:** #1844 at 9d7d9375d: the red unit file and the reader's findings are fixed (I read the diff); its reader does the delta, full run going (watcher b2u9zj3zw; #1845's is boxpsbji2). The first Access application is called "HunChess scripts" in DEPLOY and on his page.
- **Dec 26, 01:27Z: THE OPENING REHEARSAL IS DONE.** claude/opening-day at 539e5a7fb: six switches, one commit each (GLOBAL_CHAT_BOTS, SHOP_FREE, PAYMENTS.live, TRADES.enabled, TEST_ACCOUNTS_CLIENT_ID, LAUNCH.launched), nothing for the residents; units 9,646 passed, 1 red on purpose (the residents' token; #1844 settles it).
  Next: once #1844 and #1845 are in main, its helper (session_01JuCWRrVYdnaM2voK9XqJ6t, idle) takes main in, I open it as a DRAFT for the full e2e run, and it walks a new account's first match. NEVER merged before Eric's go that day. On the day: `UPDATED` in Legal.tsx, live Stripe key with or before PAYMENTS.live, ACCESS_AUD.
  Left as they are, for Eric if he asks: new accounts read "Thank you for being an early tester!" (his Nov 6 decision); the HunChess Crate shows 50 but isn't out; an admin's trade line tells a friend they're an admin; short of coins, the buy window has no button to the packs (the + at the top does it).
  Removing the residents' host altogether, if ever: containers entry, RESIDENTS_HOST binding, a new migration deleting ResidentsHost, its three vars, residents-host.ts, index.ts's parts, scripts/residents/container; by hand the secret, the Access token and purging the accounts; fair play's jobs need another home first.
- **Dec 26, 01:21Z:** #1845 = the first purchase fix (full run going). #1844's second read (session_01JuCWRsxHGA4GqStcp1xSgj): code fine, no change while RESIDENTS_PLAY is "1"; the author fixes a red unit file (health.ts loaded the container library), DEPLOY's Access order,
  "0" back to "1", stale line numbers, and pushes once. **Access on opening day, the right order:** (1) Eric makes "HunChess scripts" (`api/admin/health`, `api/admin/residents`, `api/admin/residents/*`; Service Auth, both tokens) and sends its AUD tag; (2) deploy `ACCESS_AUD` in the same sitting, see a fresh heartbeat; (3) his "HunChess admin" application; (4) the launch version; (5) Access off the rest. His setup page has this order since rev 16.
- **Dec 26, 01:22Z:** the rehearsal's right-today fixes (34e67b95f, read by me) are up as a PR from my branch, full-e2e. It and #1844 both change `launch-flags.test.ts`: keep #1844's version of those lines; whichever merges second takes main in.
  It rewords two English texts (`shop.soon`, `shop.introDiscount`): the languages helper redoes their five translations after it merges.
- **Dec 26, 01:15Z:** the host for checks only is done (c55ab235b, session_01JuCWRv3oSpAmWJBPD41sNr): PR open with full-e2e, second reader started. It also found that Access at the opening would have refused the host's calls: DEPLOY corrected.
  Asked Eric: should the practice bots keep playing ranked 1 v 1 in the first public test (recommended yes: with few players a quiet hour is an open-ended wait)? If yes, `RESIDENTS_PLAY` stays "1" and the launch-flags guard changes.
  If no: ladder leaves residents out (`LEFT_OUT`), Handbook and terms lose the practice players' line, PLAY's search offers a bot game (mockup first).
- **Dec 26, 00:52Z:** the rehearsal found: (1) right after the birthday question the first purchase ended in a dead test checkout (fixed on its branch; PR as soon as it says the sha); (2) the residents' host also runs check work,
  so it can't just go off at the opening. New helper builds "checks only, no residents" (`notes/briefs/host-checks-only.md`, `claude/host-checks-only`, full lane, changes nothing until `RESIDENTS_PLAY` "0"). About $52 a month goes on: tell Eric.
- **Dec 26, 00:01Z:** main d54dc26cc clean (2,169, 0 flaky). Won-chargeback author and reader archived. Rehearsal's first commit is up (unit tests hold both ways, 4627a92b4).
- #1858's nine review items fixed at 51a9b725e (run canceled: the box's change replaces it). Left as known: after a match takes over from the open list, Back does nothing for two extra presses; an invite's pop-up during a crate can run out unseen (it stays on the Friends page).
