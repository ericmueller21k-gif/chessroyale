# Review: inviting a friend to Auto chess (Dec 23)

Read: `claude/autochess-invite` at **698f80549**, `git diff origin/main...698f80549` (main 237417693). One pass, read only.

**Verdict: MERGE AFTER FIXES** (1 to 3, all small, all in `packages/server/src/index.ts`). I found nothing that harms 1 v 1, the other invites or the bot game for players today.

## Must fix

**1. An Accept whose answer is lost says "That invite has ended." while the game waits for them.**
- Where: `index.ts:999-1003`. The app asks again 2 s after a lost answer, as every search does. By then the invite's row is deleted (it was accepted), so the route answers `ended` and never asks the queue.
- Seen in the browser (the first answer dropped on its way back): Bob read "That invite has ended." Ann read "Opponent found…", then "Player didn't come."
- A found game doesn't have this: asked again, the queue gives the open game back.
- Fix tried, works: when the answer would be `ended`, ask `q.autochessOpen(me.id, search)` first, and answer its code with `back: true`.

**2. An invite whose answer is lost says "They can't take this invite right now.", but the invite is out, and a game can start without its sender.**
- Where: `index.ts:1004-1022`. The second ask of the same search meets its own invite, and `reinviteMs` refuses it. The sender's ticket stays in line up to 15 s.
- Seen in the browser: Ann read the refusal. Bob still had the box, accepted 5 s later, got "Opponent found…", then "Player didn't come."
- Fix: when your open invite to that friend belongs to this same search (tab and number), answer its ticket. I tried it for any repeat: the lost answer is cured, but the route test's "just invited" case then fails, so it must be the same search only.

**3. Friendship isn't checked again at Accept.** The area page and the PR say it is.
- Where: `accept` (`index.ts:997`) checks only that the sender is let in. Removing a friend doesn't delete the invite (a block does). Taking up their open invite with `friend=` (`index.ts:1016`) has the same gap.
- Seen on the server with either one removing the other, and in the browser: Ann removes Bob while she waits, Bob accepts, and the game opens.
- Fix tried, works: `areFriends` before `accept`, answering `ended`. Both places.

Each needs a test.

## Follow-up

**4. A sender who goes without a word leaves the invite open.** `endInvites` (`matchmaker.ts:205`) runs only when someone asks or cancels. The line's own timer drops the ticket after 15 s and tells nobody. In a test of an otherwise idle queue, the invite was still open 60 s later, with 9 minutes left. The friend's Accept is refused correctly, so nobody waits; only the box and the list are wrong. The area page says `ticketTtlMs` takes the box away. Fix: call `endInvites()` in `form()` after `admit`.

**5. Both pressing Play again at the same moment don't meet by themselves.** If each reads before the other's invite is stored, there are two invites and two waits (tested on the queue: no game after three asks each). Each then gets the other's box, and one Accept starts the game. The PR says "If both press it, they meet." Fix: after storing yours, look for theirs once more.

**6. Paired with a stranger in the moment an invite is being stored** (another device searching): the sender goes to that game, and the friend's box stays for up to 10 minutes with nothing behind it (tested). Fix: when `next` doesn't answer `searching`, end the invite. A thrown error at `index.ts:1022` leaves the same row.

**7. Guards that can break with every unit test passing** (23 broken one at a time in the server, 14 caught):
- The one who accepted keeps waiting after the sender has left (`inviteEnded`, the `accepts` branch). This one matters most: it is "nobody is left waiting for someone gone".
- The friend is told of the invite; the friend is told it ended.
- The friends kill switch at the invite.
- `autochessOpen` waiting for a seating; "paired while it was read"; the sender answered at once; `theyMay` when taking up their invite (`accept` checks the same thing, so this one is spare).
- `invited` missing from the view also passes the unit tests, but the browser test's Play again covers it by reading.
- The app's part has no unit test. The question over a bot game is tested with an Auto chess invite only. I tried a lobby's, and it is right.

## Notes

- **1 v 1's queue changes in one small way** (`queue.ts:239`, `before`): a new ticket now remembers the other tab's search too. With two tabs of one account that both cancel and search again, the second starts the wait afresh, where today it joins the first's. I ran 4,000 random two-player, two-tab histories through main's queue and this one: 120 differed, all of them this, and none in a poll, a cancel or a pairing.
- **`invitedAt` isn't cleared during a game** (`AutoChess.tsx:600`, `633`): the clearing comes after the early returns, so a canceled invite, then a bot game, redraws the page every half second until the game ends (by reading). Clear it in the timer.
- An inviter who reloads forgets the 30 s wait, so the friend's Invite looks ready and then says "They can't take this invite right now."
- With friends paused, an open invite can still be accepted.

## Checked and right

- **The private search:** the code is made by the server; a `code` sent by the app is ignored. A third friend, the right code from the wrong account, a wrong code and a used one all get `ended`. A stranger is never paired with either.
- **Who may:** the refusals (not let in, no friend, yourself, nobody, Do Not Disturb, a block, just invited, the hour's cap) have the same words and wait the same 0.7 s; nothing is stored and no queue is asked. Your own open game comes first and says nothing about them. A sender no longer let in: `ended`. A block deletes the invite, and the sender reads "declined".
- **Moments:** Cancel, another search in this tab or another, a reload, no more asking: the Accept after each opens nothing. A cancel during the seating waits for it and leaves the game.
- **Accept over a bot game, any invite** (browser, a lobby's): it asks; Cancel keeps the game, the box and the invite; Leave opens the lobby. Once the game is over, or on the start, it doesn't ask (by reading).
- **Play again:** the mark comes from the server's view, so a reload keeps it. A game stored without it reads as a found game, and older code ignores it.
- **Pays nothing:** the game's object writes no result, quest, coin or fair play record, invited or not.
- **One queue for the world:** the queue's name is the same as today's (`byRegion` is off), so no open game is forgotten at the deploy.

**Run:** 250 unit tests in 12 files (friends, the queues, the matchmaker, Auto chess, server and app) and `tsc` for both, clean. `e2e/autochess-online.spec.ts` on the phone project: 7 of 7, one run, with this machine's own Chromium, not the project's pinned one. The browser findings used a throwaway spec. Not run: the friends, home and 1 v 1 browser specs, and the desktop project.

# Second read: the fixes (Dec 23)

Read: `git diff 7fd09b865 c733b2fae` without what is already on main, so 542eef17 and the merge of main (2c80d440).

**Verdict: MERGE c733b2fae, once CI is green.** GitHub showed no check runs for that commit when I looked. Must-fixes 1 to 3 and follow-ups 4 to 6 are fixed. One small wrong line (A) can go in this push or the next.

## Follow-up

**A. "You lose this game." stays up after you've won.** Accept a friend's invite during a game against a person, leave the question open, and the other player leaves.
- Seen in the browser: the card said "You win the match!" and the question over it still said "You lose this game. It doesn't change your rank or coins." 25 s later.
- Leave then loses nothing, so only the words are wrong. The side menu's question can go stale the same way (by reading).
- Two causes: the app isn't drawn again when the game ends, and `AutoChess.tsx:691` replaces `note` at the end but keeps `joinNote`.
- Fix: replace `joinNote` there too, and draw the question again, or close it, when the game ends.

**B. One missing test:** `invitedBy` (`queue.ts:265`) without its account check passes every unit test. The code is right. Add "another account, the same friend, tab and number: null" to the replay test.

## What I looked hard at

- **The lost-answer replay.** It needs the signed-in account, the same friend, the same tab and exactly the same number. On the real route and queue: an older number, a newer one, another tab and no number all got the refusal. Another account with the same friend, tab and number got a ticket of its own. A repeated Accept gets its game while it's open and "ended" once it's over; a third friend with that code gets "ended". A replayed ticket cancels as any other, and the invite closes. If the friend declined in between, the replay gives the ticket and the next ask says "declined".
- **Declined invites kept until the wait is over.**
  - They don't show: every read that lists, counts or accepts an invite checks that it's open. Only the 30 s wait and your own data export read closed ones.
  - They don't block a friend: the wait is one sender to one player, from when the invite was sent. After a decline, the other way round and another friend's invite both went through.
  - They don't pile up: one row a pair, replaced by the next invite, and gone at the first 10-minute cleanup after the 30 s.
- **Old apps.** Joining a lobby or party from an app not yet reloaded closes the invite as a decline. The one effect is that its sender may be told "You just invited them. Give them a moment." until 30 s after sending it. The join itself and a 50 v 50 party's seat are unaffected (by reading).
- **The two new lines.** "This game ends, and nothing from it is recorded." is true: the bot game sends and stores nothing. "You lose this game. It doesn't change your rank or coins." is true while the game is on; see A.
- **Both inviting each other:** one game, both apps get its code, and neither invite is left. An invite and an Accept with different codes still never pair.
- **Gone without a word:** the invite closed by itself with nobody asking the queue. 1 v 1's queue runs the same new line and finds nothing to do.

**Guards:** I broke 19, one at a time; the unit tests caught 18. The other is B.

**Run:** 293 unit tests in 13 files and `tsc` for app and server, clean. Phone project, one run, this machine's own Chromium: `autochess-online.spec.ts` and `friends.spec.ts`, 18 passed and 1 skipped. Not run: the desktop project, and the 1 v 1, Squads, boss party and Battle Tower browser specs.

# Last look: the question once the game is over (Dec 23)

Read: 60258db6a, only its own commit (`AutoChess.tsx`, one line in `App.tsx`, the two new checks). The decision note's trim after it (82c35becb) is docs only.

**Verdict: MERGE 60258db6a, once CI is green.** GitHub showed no check runs for it yet. A and B of the second read are fixed. Nothing new found.

- **The new line is true after a game against a person too.** The server writes no result, stats, coins, rank or fair play record. It keeps the game itself for 5 minutes after the end (`keepMinutes`), so both can still see how it ended, then deletes all of it.
- **The redraw** happens once as a game ends, the bot's too, and can't loop: it runs only when `on` changes. The side menu's question, over a game against a person, now changes to "You go home." as well (by reading).
- **The box stays the same size** with the old line, the bot game's and the new one: 320 × 160 at all eight key sizes, 288 × 160 at 320 px wide.
- **Both new checks fail without what they guard:** the browser test without the redraw, and without the new line; the replay test without the account check.

**Run:** the new browser test passes on the phone project (one run, this machine's own Chromium), the 32 unit tests in `autochess-do` and `autochess-route` pass, and `tsc` for app and server is clean. Nothing else was run again: the PR's whole suite covers it.
