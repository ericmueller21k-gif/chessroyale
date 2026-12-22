# Brief: a vote stored once, a message written once (Dec 22, from the improvement hunt, notes/hunt/crowd.md findings 1 and 2, checked again)

START WHEN claude/play-fixes-connection has its last sha: it edits the same functions (castVote, sendTally, `store` in lobby-do.ts). Branch claude/crowd-one-copy from that sha
(or from main once it's merged). One PR. Lane: full (`full-e2e`): it's what the lobby stores and sends. Read docs/areas/match.md and ops.md first.

**Now:** each vote stores 100 copies of the same list (lobby.ts:2628, `castVote`), and each message to the lobby is written out 100 times and searches every socket (lobby-do.ts:203, :262).
**The checker's numbers** (100 people, 52 s of a real local match): server work 7.9 s → 3.7 s with one stored copy → 1.6 to 1.9 s with one text and one socket list too. Stored a vote:
2,273 KB → 23 KB; a 24-turn match: 968 MB → 157 MB. The finder's patch is in crowd.md: start from it.

**Change in the finder's patch:**
1. Clear the socket list in `refuseResident` too (the second place that rewrites a socket's attachment, about lobby-do.ts:1004), not only at `hello`.
2. Keep only the last message's text, not a map of all: a broadcast sends the same object back to back. Never send an old `now`, or the text of an object changed since. Measure it.

**Must hold, each with its test:** a match running while the new version deploys reads what the old one stored; an older object store read by the new code and the other way round; a player who joins,
leaves, reconnects or opens a second tab in the middle of a broadcast gets each message once; who sees which votes doesn't change; the 1 v 1, the raid and Squads aren't touched or are measured too.
Also crowd.md's one-line vote close after everyone voted (lobby.ts:2570), if play-fixes-connection doesn't have it already.
