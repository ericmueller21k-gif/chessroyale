# Auto chess: inviting a friend (the plan, Dec 23)

Mockup: `stills/mockup.png` on branch `stills/autochess-invite` (two phones and a laptop). It is drawn over the real screens; nothing is built yet.

1. **What it reuses.** 1 v 1 has no friend invite. The "+" on an empty seat, the friends sheet and its Invite, and the box with Decline and Accept are the 50 v 50 party's.
2. **You:** on the start, the empty platform says "Invite a friend" with a "+". Pick one, then "Waiting for Bo…" with the clock and Cancel. The row of four buttons stays as it is.
3. **Your friend:** "Ann invited you to play Auto chess". Accept goes to the start's stage and the game opens. The box waits while they're in a match, and over an Auto chess game Accept asks first.
4. **Answers,** under "Invite a friend": "Bo declined." or "Bo didn't answer." after the invite's 10 minutes. A late Accept says "That invite has ended." and never leaves them waiting alone.
5. **Server:** an invite is a search only those two can enter, by a code the server makes and checks against the stored invite. So 1 v 1's cancel, late answer, reload and two-tab rules hold with no second copy of them.
6. **One at a time:** inviting ends your search, and searching or a bot game ends your invite. An account with an Auto chess game open gets that game back, whichever way it began.
7. **Every way out drops the invite:** Cancel, Back, the side menu, Play a bot, Find a player, a reload, a closed page, a block by either.
8. **Who:** admins and beta testers, checked by the server on both sides at the invite and again at Accept. The invites' own rules hold (Do Not Disturb, blocks, who may invite you, 60 an hour).
9. **Pays nothing:** no rank, rating, coins, XP or crates, the same as a found game. The stored game doesn't change; the invites table gets one new kind.
10. **Tests:** the queue and routes in units; in browsers, accept, decline, cancel against accept at the same moment, leaving each way, and Accept during a game. Full lane, one PR.
