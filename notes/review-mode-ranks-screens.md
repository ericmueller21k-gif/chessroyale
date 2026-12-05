# Review: #1258, ranked 50 v 50 and Squads on screen (R2), Dec 5

Reviewer: a fresh helper, read-only on `claude/mode-ranks-screens` (head `a49a202c`). Brief: `notes/briefs/review-mode-ranks-screens.md`.

## Verdict

**Merge-ready. No blockers and nothing important.** The server change is small and correct, every rank line matches what
`/api/xp?game=` and `/api/me` actually answer, and the lock on home matches the server's per-mode lock exactly. Five minor findings
and five nits follow. The minors are each a few lines and can go in this PR or one follow-up, as the director prefers. The one
judgment call left to the director is call 3 in the decision note (the in-match Leave and Resign confirms are unchanged; see M1).

Run here: typecheck (core, app, server, e2e) is clean. The touched unit tests pass: `ranked-leaves`, `ladder`, `public-profile`,
`handbook`, `mode-ranks-store` and `me-round-trips`, 109 tests in 6 files. I did not run e2e locally; CI's run (every spec, since
`api.ts` is a shared foundation) decides that.

## What I checked, and what holds

- **`/api/me`'s new fields.** `crowdRank`, `squadsRank` and `modeLeaves` are read only for `user.id` (no other account's data). Each
  is null unless `modeRanksOn(env, mode, now)`, which is the same check `/api/xp` and the public profile use. The leave rules are also
  null under `PAUSE_LEAVE_PENALTIES`, matching `modeLockOf`. All four reads go inside the existing `Promise.all`, and `me-round-trips`
  (≤ 5 waves) still passes with both modes on (its env has `MODE_RANKS_LIVE` and no pause). The new test covers on, off and the leave
  rules resting. See N2 for the read count.
- **The rank lines against the server.** `gameRankOf` returns `counted` (this match is the mode's `last_match`), `rp` (null in
  placements and when the match didn't count), `rank` and `waiting`. `modeRankParts` and `modeRankLine` cover every case:
  - undefined is "Updating…";
  - null is "Unranked";
  - `waiting` is the Squads wait line;
  - `!counted` is "No change" (with "Only bots" / "no other players" / "only bot squads" when no other person played);
  - in placement it shows "Placement 2/3";
  - `rp === null` after placement is "Placed: <rank>";
  - otherwise it shows the signed change.
  The rank is written in the same `results` row as the XP, so setting it from the first XP answer that has `xp` is safe.
- **The Squads wait.** It asks every `MODE_RANK_WAIT.waitAskMs` (5 s) and stops after `waitMinutes` (15). The values are in
  settings.ts. See M2 for what the screen shows after the stop.
- **The leave lock against the server.** The server locks 50 v 50 on `/api/play` (Default and Bots off, `index.ts:385`), Squads on
  `/api/squads/play` (`index.ts:566`), and a party of either mode when any member is locked (`squads-do.ts lockedMember`). Home's
  `leaveMode` greys PLAY for 1 v 1, for Squads (solo queue or party), and for 50 v 50 unless it's the offline bots game
  (`type === "solo" && !partyPicked`). So 50 v 50 with bots is never locked, and a party's PLAY greys when *you* are locked. When a
  teammate is locked, the server's `partyLockedLine` says so in the queue, which is the right split because the app can't see
  others' marks. The thresholds match core's `leaveStanding`: "N more leaves lock" is `lockAt − marks`, floored at 1, so it reads
  correctly after a lock expires while 8 marks are still in the window. The countdown uses the same `lockedUntil > now`.
- **The ladder.** Each tab loads its own mode (`/api/ladder?mode=`), and `answer.mode === mode` guards the kept answer. `?mode=` is
  read first, then home's pick, then 1 v 1. Back from a profile returns to the tab it came from. `keptSearch` drops `mode` everywhere
  else, so home's pick can't leak into the ladder's address, and `viewUrl` keeps only a valid ladder mode. The rows use `r.games` and
  `r.wins` (1st places) per core's `LadderRow` comment.
- **The Handbook.** Every number comes from settings: `MODE_RANKS.*.placements` (3), and `LEAVES.leaveRp` (10), `lockAt` (8),
  `window` (20) and `lockHours` (24). The facts match the server: placed last of what's still open, the fee on top, the party left out
  of 50 v 50's field (core `crowdField`), and only squads with people in them compared. The fee is skipped in placements, which the
  Handbook leaves out; that's fine under writing.md's "don't over-explain".
- **Nothing hidden, nothing shifts.** The podium's box has one fixed width (100 / 84 px), from its first frame. Squads' line has a
  `min-height` and is there from the first frame. Home's name block reserves two lines under 1024 px for every pick (`min-height:
  32px`), so tapping a mode moves nothing. The profile's layers share one cell. The ladder's tabs are all live with no greyed state
  left.
- **The key-size sheets** (all seven, every cell). The podium has "−6 RP / Gold II – 45" whole at 360 px, and "You · out at move 18"
  is whole too. Home 50 v 50 and Squads: the mode name sits above the rank on phones and on the 900 window, and inline from 1024 px.
  The lock line and greyed PLAY read correctly everywhere. The profile's stats and Recent RP show in every cell. On the ladder,
  1024 × 768 has dropped the two extra columns and the names fit. Figures keep their size. One gap: see M4.

## Findings

### M1 (minor, the director's call). The in-match Leave and Resign confirms still say nothing about 50 v 50's and Squads' cost

The brief asked that "where 1 v 1 warns before its lock, these modes warn the same way". Home's note and the line above PLAY now do
that. Decision call 3 leaves the match menu's confirms unchanged, because the app doesn't know whether a lobby counts. That reasoning
is sound: a wrong cost line is worse than none. It is still the moment a player is about to take a mark.
**Fix (follow-up):** have the lobby's state carry `ranked: boolean` (`crowdRankedLobby` / `squadsRankedLobby` are already computed
server-side), then add a line to the confirm: "Leaving now counts as last place still open and costs 10 RP more." Without it, the
director should accept call 3 explicitly.

### M2 (minor). After the 15-minute stop, a Squads line that is still waiting stays "Rank updates when every squad is placed" forever

`waitForRank` (`xp.ts`) returns at the deadline without touching the slot, so the line and the podium-style "Waiting…" never resolve.
That's rare, since the wait is at most the rest of a round, but when it happens the line promises an update that never comes.
**Fix:** at the deadline, call `slot.set({ ...last, waiting: undefined, counted: false })`, or add a final state that reads "Your rank
will show on your profile". Either way, one line in `waitForRank` and one case in `modeRankLine`.

### M3 (minor). The wait keeps polling after you leave the screen

`waitForRank` runs up to 180 asks of `/api/xp` (each 2 to 4 D1 reads) whether or not anything still shows the rank. That includes
after you go home and queue again. **Fix:** stop the loop when `slot.subs.size === 0`, checked each turn. `followGameRank`'s
unsubscribe already removes the screen's listener. The XP asks have the same pattern, but they are short and bounded by
`XP.asksMs`.

### M4 (minor). The ranked Squads line isn't on any sheet

`sheet-squads-results.png` is a test lobby, so every cell reads "Unranked match". The longest real lines, "Rank updates when every
squad is placed" (38 characters) and "No rank change: only bot squads", are 14 px bold with `white-space: nowrap; text-overflow:
ellipsis`. At 360 px they may clip. **Fix:** fake `/api/xp`'s `rank` in `scripts/screen-stills/mode-ranks.spec.ts`, as the podium
still does, and shoot the waiting line and a "+18" line. If it clips at 360, shorten the text (for example "Rank updates when all
squads are placed") or let it wrap to two lines with a two-line `min-height`.

### M5 (minor, writing). "No rank change: Gold II – 45" reads as if the rank were the reason

When others were real but the match didn't count (an unranked lobby, a hold or an unvouched squad), `modeRankLine` puts the rank where
a reason goes. **Fix:** write "Gold II – 45 (no change)", which matches the "(+18)" form of the counted line.

### Nits

- **N1.** `MODE_RANK_WAIT` and its doc comment were inserted between `MODE_RANKS_LIVE`'s doc comment and its declaration
  (`settings.ts` ~4286-4297). `MODE_RANKS_LIVE`'s JSDoc now sits on nothing, and editors show the wrong hover text. Move the new
  entry below `MODE_RANKS_LIVE`.
- **N2.** In `/api/me`, `modeSummary` and `rankedLeaves` each read the same `ranked_modes` row, so each mode costs 4 to 6
  statements where 3 to 5 would do. That is 8 to 12 statements added to every app load. The round trips are unchanged, so this is
  cost only. Pass the row into `rankedLeaves`, or fold the two, if the director wants the reads back.
- **N3.** A change of zero shows "+0" in `modeRankLine` (`rp >= 0 ? "+"`) but "0 RP" on the podium. Pick one; 1 v 1's result line
  is the model.
- **N4.** The profile card labels the 1st-place share "Win rate", while the ladder calls it "1st %". In 50 v 50, "win" can also mean
  your team won. "1st %" (or "1st-place rate") on the card would match the ladder.
- **N5.** On the ladder, a failed mode's `note` (for example a resting mode's 404 reason) stays when you tap another tab. Clear it in
  `pick`. Separately, when every XP ask fails, `gameXp` sets the rank to null, so the box says "Unranked" rather than "—". That's
  rare and harmless.

## Checks changed (from the PR body, confirmed against the diff)

`public-profile.spec.ts` "the Ranked Standing menu" changes from "Coming soon" to live entries. `home-ranked.spec.ts` "the season
ladder" changes from greyed tabs to live tabs. Neither guards an `eric.md` rule, as the PR says. There are no other changes or
removals.
