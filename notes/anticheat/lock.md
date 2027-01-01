# The lock: what it does, what lifts it, what's left

Lane: after-caught (branch `claude/after-caught`). Newest first. The reason: `docs/decisions/2026-12-31-account-limits.md` on that branch.

## Dec 31: built, not live
**It waits for the new lock rule.** Today's lock also closes on honest people who play about eight memorized engine moves every game (the 1 v 1
lane's finding), so this merges only after that rule is live. Nothing here decides who is locked: that's `duelLockSettings` in `packages/anticheat`.

**From which stage:** `FAIRPLAY.anticheat.limitsFrom`, today `"lock"`; `"pool"` is the other value. Watch, review and the pool aren't limited.

| Place | What a locked account gets | What others see |
|---|---|---|
| Trades and gifts | "Trading isn't available right now." An open trade ends at the lock, every copy where it was | the trade is canceled; a new one: "NAME can't trade right now." |
| Parties (Squads, 50 v 50, Boss Battle, Battle Tower) | "You can't start a party right now." / "You can't join a party right now." In one already: they leave it, never during its game | they didn't join, or they left |
| Private lobbies | "You can't start a lobby right now." / "You can't join this lobby right now." A seat already taken stays | they didn't join |
| The Hidden Boss's fight | the party line, at Challenge | nothing |
| Weekly Cup | "You can't join the Weekly Cup right now." An entry for a cup that hasn't started ends at the lock. A cup under way: they play on and are struck at the finish; a person signs it off, and Undo stands | places move up |
| Ladders, tier places, Top N% | theirs looks the same to them | left out, as the whole pool is |
| Everything else: solo, bots, the open queues, what they own | as anyone | |

**What lifts it:** leaving the pool. The row goes, and each limit is read from that row when it's asked, so nothing has to be switched back on or
paid back. Today only a person lifts a lock.

**What a person sees:** the case page says since when, how many trades and parties were refused, and the trades made since the pooling.

## What a review (the gray area) holds
Eric, Dec 31: "if they're in the gray area, nothing happens with this stuff."

| What | Held before | Held after this branch | Why |
|---|---|---|---|
| 50 v 50 and Squads rank points, and each mode's hidden rating | yes, for good | **no** | nothing gave them back when a review closed clean; 1 v 1's already moved |
| Play coins and the coin boost | yes, for good | **no** | the same |
| Online rating and its chart (and their own Top N%, worked out from it) | the last week's and later results, until a clear | **no** | the director, Jan 1: the same reason. What an open review holds now counts again as it closes |
| Counting in everyone else's Top N% | counted, by the rating held down | left out | as the ladders: nobody suspected counts against others |
| A place on other people's ladders and the top tiers | left out | left out | the director, Jan 1: they stay; they see their own place as ever; back the moment the case closes |
| 1 v 1 rank points | no | no | since Dec 3 |
| XP, levels, quests, crates from play, tokens, etchings | no | no | never held |
| Trades, gifts, parties, private lobbies, joining the Weekly Cup | no | no | the limits begin at the lock |
| A Weekly Cup prize | a person signs the event off | the same | the anticheat-modes lane holds a prize while its winner's case is open |
| Santa's and the Snowman's prizes | wait for a person's look | the same | the director: they stay |

A ban holds all of it, as before: rank points, rating, coins, and no sign-in.

## What's left
- Trades between the pooling and the lock stand. A person sees them on the case page; taking anything back is their call.
- A cup signed off before the lock keeps its winners in Past winners (the director, Jan 1: fine).
- Auto Chess's invited games aren't covered (decided).
- The Weekly Cup's prize hold while a winner's case is open: the anticheat-modes lane.
