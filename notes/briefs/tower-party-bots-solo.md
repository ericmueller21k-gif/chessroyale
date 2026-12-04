# Battle Tower: bots in a party (for testing), friends in a solo climb up to floor 10, solo and squad bests on the profile (Eric, Nov 28
~01:20 UTC). Opus, xhigh. FULL lane (runs and bests are stored data; the party room's rules)

Read `notes/briefs/rules-common.md` first, then `docs/areas/battle-tower.md` (all of "The party", runs and kinds, `tower_best` by kind,
"Alone") and `docs/areas/hub.md` (profiles). Branch `claude/tower-party-bots` from `origin/main`.
**Eric:** "if I go to the Battle Tower and talk to the clerk, can I already queue up with bots ... I want to play test with some bots."
(Today a tower party is accounts only, no bots, two or more to start.) And: "we decided it saves whoever the host is ... that's fine ...
as long as you can invite other people ... If you start a solo boss mode ... up until level 10, because those are easy, you can invite
players to your party to play, but after level 10, it's locked in if you're in solo mode, because ... on your actual profile we want
to add your best climb in solo and your best climb in squad."
1. **Bots in a tower party (admins first, for playtests):** the party's waiting card gets **Add a bot** (up to 3) for admins; a bot takes
   a seat with a bot name and look (the town's bot looks) and picks moves the way the Boss Battle party's/crowd's bots do (reuse it; its
   strength per the floor), counts toward "two or more to START", and never holds a copy of the run. A party of one admin plus bots can
   climb. Players don't see Add a bot yet (a one-line setting to open it to everyone later; say it in the decision note).
2. **Friends in a solo climb (Eric, Dec 4, replacing the Nov 28 reading; his words: "the first 10 levels are free to play by
   yourself or with other people... any round you play with people [after that] turns... the whole thing [into] a squad... You
   could play 20 levels by yourself and then invite a friend for one game and then do 10 more by yourself. It still counts as a
   squad"):** a solo climb can always invite friends / open its party; nothing is locked or greyed.
   - **Floors 1 to 10:** playing them with others changes nothing: the climb stays solo.
   - **Any floor after 10 played with anyone else** (a friend, or a bot) makes **the whole climb a squad climb, for good**: it counts
     for the squad best, never the solo best (the solo best is the highest floor of a climb that stayed solo; a climb that turns
     squad stops counting there, earlier floors included). The host's save is the climb, as now.
   - **A one-time heads-up** the first time you invite or open your party on a solo climb past floor 10: "Heads up: playing with
     others after floor 10 turns this climb into a squad climb. It will count for your squad best instead of your solo best." Buttons
     **Invite anyway** and **Cancel**, and a **Don't show this again** box (kept on the account). Same pop-up look as the game's others.
3. **The profile:** "Battle Tower: best solo floor N · best squad floor M" (from the stored bests by kind; "-" if none), on your profile
   and anyone's.
Server checks every rule (a client can't add bots without admin, decides when a climb turns squad, never the client). Tests: unit (bots seated and
voting, the floor-10 rule: a shared floor 1-10 keeps it solo, a shared floor 11+ turns it squad for good, the bests by kind), e2e (an admin + 2 bots climb a floor; a solo run at floor 3 invites a friend and stays solo; at 11 the heads-up shows once, then the climb is squad; the profile line). `.pr-body.md` (at most 40 lines), decision note, area pages, `.done`.
