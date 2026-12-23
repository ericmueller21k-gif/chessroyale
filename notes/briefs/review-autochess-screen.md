# Independent review: Auto chess between two people, the start screen and the game (Dec 23)

Read only: you change no branch. Read `rules-common.md`, CLAUDE.md, LESSONS, `docs/areas/autochess.md`, `notes/briefs/autochess-pvp.md`,
`notes/reviews/autochess-server.md` (the server's three reads: what was already checked) and the PR body `notes/pr-body-autochess-screen.md`.
The branch is `claude/autochess-pvp-screen` at **c3bb05f07fc33965ac66cd9e7633e928958d555b**, stacked on the server's PR #1692 (ef6df9246).
Read its own part: `git diff ef6df9246...c3bb05f07`.

Admins only until `AUTOCHESS_PVP.live`. **1 v 1's search (`DuelQueue`) and the bot game are live for every player today**, and this changes both.

Look hardest at:
1. **1 v 1 unharmed:** `DuelQueue`'s new `game`, the cancel that now names the test pool and uses `keepalive`, the saved search after a
   reload, `PlayerName`'s `fit="two"` in every place it's used.
2. **The bot game unharmed:** the side menu's Leave question, a reload, its pause and speed, its messages' new width, guests.
3. **The new server part:** round 1 is dealt as the meeting begins. Can either player learn or do anything early (the other's army, a buy, a
   move, a reroll during the meeting)? What if one leaves, reconnects or never comes during it? `wins`, `losses` and the shop are sent in
   every step: only ever your own? Is a game stored by the server of #1692 still read right by this one?
4. **The search:** found at the same moment as Cancel, Play a bot, Back, a closed tab, two tabs, a lost connection; refused (paused, banned,
   already in a match); nobody left waiting for someone who's gone.
5. **The game online (`autochess/online.ts`, `AutoChessPeople`):** what the screen shows is what the server says, after quick double taps (Buy XP, reroll,
   sell), a refused tap, a late or repeated message, a reload in each step, a clock that's wrong on the phone, a new app version mid-game, a
   phone that slept. No fetch or timer left running after leaving.
6. **The idle rule:** `here` with `no: true` shows nothing and is sent again on the next tap; someone who's there never loses as gone.
7. Fair play: nothing about the other side beyond what the screen shows is in the messages.
8. Tests that would still pass with the thing they guard broken: break the guards one at a time.

Prove a finding where you can with a small failing test in your scratchpad. No whole e2e; the online spec on one project is fine. One pass, about
40 minutes. Looks are the layout watch's and the director's. Hand back: findings ranked (must fix / follow-up / note) with file:line and what
a player would see; what you checked and found right; MERGE, MERGE AFTER FIXES or NOT. Write it to `notes/reviews/autochess-screen.md` on
claude/director-notes (pull --rebase first), and message the director (session_01JuCWRvS8s1R844zXALBNfq).
**The repo is public: a weakness that works on the live site today goes only in your message to the director, never in a file.**
