# 50 v 50: tell a cut player who left what they earned (from the director, Dec 26)

98 of a 50 v 50's 100 players are cut before the end, and most real people will leave once they are. Today that player is never told what they earned: the confirm says "You're already out, so your result stands. You'll go home.",
home says nothing, and minutes later XP, coins, a crate and a key are in their account without a word (still 02 on `stills/second-walk`).

Read first: CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md`, `notes/briefs/rules-common.md` (on `claude/director-notes`), `docs/areas/crowd.md`, `docs/areas/hub.md`, `docs/decisions/2026-12-26-invite-first.md`,
`docs/decisions/2026-12-13-end-screen-buttons.md`.

**What's known:** they're paid at the match's end (`lobby.ts` `leaveMatch` marks the result `deferred`; `queueResults` writes it). The end page reads its reward with `onlineGameXp` (`/api/xp?game=<code>`).
**The way to build it (smallest; no server or database change):** on Leave after a cut, the device remembers the lobby's code (one small key, one match, dropped after it's shown or after a day). On home, `/api/xp` is asked until the reward is there, seldom and only while home
shows (pick the gap from how long a match runs after a cut; say what it costs in requests), and then one pop-up shows it, once.

- **The pop-up:** reuse the end page's reward box and home's one-time notices: your place, the match's mode, XP, coins, crates and keys, one button. No new art, no new animation. American English, plain whole sentences, nothing extra.
- It follows home's rules: one pop-up a visit, never over an invite, a window you opened, the queue, a match or the walkthrough (`tutorialsHeld`, `otherNoticeUp`, `first-games.ts`). A reward the player has already seen in another way isn't shown twice.
- **The confirm's line** (`match.exitOutHome`): propose words that say the rewards come when the match ends. Only true ones: check a guest, a private lobby, bots only, and a player removed for missed moves.
- Does a Squads player who's out, or a raid's, have the same gap? Say so in the report; build only 50 v 50.

**Eric sees it before it merges.** Build it on `claude/cut-player-rewards` (from main), and make the stills he'll look at: the whole phone page (440x786) and the whole computer page (1886x959) at deviceScaleFactor 2, light mode, with a real reward in it.
Also a key-size sheet for the director. Put the stills in a separate last commit on your own branch and tell me its parent's sha: that is the PR's head.

Rules: targeted lane; two or three focused checks in existing specs; guard tests of Eric's rules are never edited (tell me); one short decision note; `docs/areas/crowd.md` kept true; list the new English keys. `node scripts/impact.mjs --diff` before pushing. About an hour and a half.
Report by message: the head, a PR text of 40 lines or fewer, the words a player sees, what you didn't check.
