# 50 v 50's and Squads' ranks on screen, the follow-up (Dec 5, 2026)

From the review of #1258 (`notes/review-mode-ranks-screens.md` on `claude/director-notes`): its M1 to M5 and N1 to N5. How it works:
[ranked.md](../areas/ranked.md), "Mode ranks"; [hub.md](../areas/hub.md).

**Calls (the director or Eric can reverse any):**
1. **The lobby says `ranked`** (replacing call 3 of [the first note](2026-12-05-mode-ranks-screens.md)): one optional flag on the 50 v 50's
   and the Squads lobby's message, from `crowdRankedLobby` / `squadsRankedLobby` (moved beside each lobby so its message can use them).
   It's the lobby's word only; whether your leaves count comes from `/api/me` (`modeLeaves`: null for a guest, a resting rank or paused
   leave rules), so the line shows only when both agree.
2. **Only Resign's confirm gains the line.** Leave in these modes is before the match (nothing recorded) or once you're out (your result
   stands), so it costs nothing. The line goes in the same sentence box as 1 v 1's (`resignNote`), in the Handbook's words: "Leaving puts
   you in the lowest place still open and costs 10 RP more." (Squads: "…counts as the lowest place your squad could still finish…");
   in placements "…and goes on your record." The confirm's width is fixed and its words are chosen as it opens, so nothing shifts.
3. **The Squads wait's end** reads "Your rank will show on your profile" (the podium's box: "See profile"), and the wait rests while no
   screen shows the line, asking again when one does, with the same deadline.
4. **Zero reads "+0 RP"** on the podium, as 1 v 1's "(+0)". **The profile card's share is "1st %"**, the ladder's word.
5. **The real Squads lines fit**: measured at every key size on the results screen, none cut, so none was shortened.

- Review B1 (director, Dec 5): the Resign cost line shows only when the match can move a rank: another person on a 50 v 50's standings, or
  another squad with a person in it (`crowdOthersReal` / `squadsOthersReal` in ranked.ts, which the results screens use too). A bots-only
  match charges nothing, so it promises nothing. Accepted, rarer: everyone else is in your own party, or every other person is a guest;
  the app can't see those, and the line then over-promises.
