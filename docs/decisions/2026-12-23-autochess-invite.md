# Inviting a friend to Auto chess (Dec 23, 2026)

Eric's order: after the start screen, let a player invite a friend. Same audience as the mode itself: admins and beta testers, both sides.

- **1 v 1 has no friend invite to copy**, so this uses the 50 v 50 party's pieces: the "+" on an empty seat, the friends sheet, and the box with Decline and Accept. No new screen. "Invite a friend" takes "Opponent"'s place on the start, because a fifth button doesn't fit the row on a small phone (the director's OK, with the mockup).
- **An invite is a search for two.** The queue's rules for cancel, a late answer, a reload and two tabs hold without a second copy of them.
- **One refusal, in the same words and no faster, for every reason.** Saying which would tell who is a beta tester, or who has blocked you.
- **Ten minutes, as every invite,** but only while the sender's app is asking. A phone that sleeps for 15 seconds (`ticketTtlMs`) ends it: a game never opens for someone who has left.
- **Taken back, then sent again within 30 seconds** (`reinviteMs`): the friend shows "Invited", greyed, so canceling isn't a way to send box after box. A declined invite counts for the 30-second wait, for every kind of friend invite.
- **Play again after a friend's game invites that friend.** The game keeps one optional mark for it (`invited`).
- **Accept in a bot game asks first**, for every kind of invite. It didn't before.
- **Auto chess has one queue for the world,** even if `CAPACITY.queue.byRegion` is turned on: friends may be anywhere.
- It pays nothing, as a found game: no rank, rating, coins, XP or crates.
