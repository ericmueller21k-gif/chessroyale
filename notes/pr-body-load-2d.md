# A held seat whose player never connects goes to the next in line

**For players:** when someone's phone drops after they press PLAY, their seat goes to the next player about 20 seconds later. Before, everyone else in that lobby waited out the minute for bots. This is for 50 v 50 and raids. If your own lobby fills before you get in, the queue screen stays up while the app finds you the next one.

**What was wrong:** a seat is held 20 s for a player on their way. Once a lobby's seats were all taken or held, the matchmaker opened the next one and never went back.

**What changes** (`matchmaker.ts`): it remembers the lobbies it filled and offers their lapsed seats to the next players first. A full lobby is asked again after another hold's time while it still waits, and forgotten once it starts. The list is in memory only. Parties, Squads, 1 v 1 and Auto Chess seat as before.

**Too late for your seat** (`App.tsx`): PLAY already asked again by itself, twice at most, but "Can't join: This lobby is full." showed meanwhile, and stayed up if the servers were busy. Now the queue screen shows until it gives up, and Cancel stops the asking. This also fixes an older fault: a refusal that arrived before the app was listening was never shown, and the queue screen stayed up for good.

**Measured locally** (the real matchmaker and lobbies on a fake clock, each player connecting after 1 s; PLAY to a full lobby, p50 / p90)

| Players a second | Never connect | Before | Now |
| ---: | ---: | ---: | ---: |
| 15 | 0% | 4 / 7 s | 4 / 7 s |
| 15 | 1% | 55 / 59 s | 24 / 53 s |
| 15 | 5% | 57 / 59 s | 28 / 57 s |
| 15 | 9% | 57 / 59 s | 47 / 58 s |
| 3 | 5% | 43 / 57 s | 42 / 56 s |

**For the reviewer**
- More players can now come too late for their seat, so the asking again matters more.
- A seat offered in a lobby's last seconds can miss its start. It takes no players in its last 2 s, as before.
- Each lobby left costs about two more calls, about 20 s later.

**Checks changed:** none. `crowd-party-do.test.ts`: its stand-in lobby gained `joinable`. Added: five cases in `held-seats.test.ts`, one in `matchmaker.test.ts`, two in `busy.spec.ts`. Without the fixes, four of the six unit cases and both e2e cases fail; the other two guard against offering a seat too soon or in a started lobby.

**Results:** the server's 3,227 and the app's unit tests pass; the two new e2e cases passed 12 of 12 runs (phone). No new screen: the queue screens that exist show in place of the message. Not tried against a real Cloudflare matchmaker.

**Lane:** targeted, plus an independent review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuix7qdEpYKVnDp31v
