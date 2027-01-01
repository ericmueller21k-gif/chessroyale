# A 50 v 50's real opponents are counted at the end of the match (Jan 1, 2027)

The director picked this as a follow-up to [the daily limit on small matches](2026-12-31-small-50v50-limit.md).

**What changed.** A 50 v 50 is a small match when fewer than 10 real opponents stayed in it. Someone stayed if they were still in when the
player's own match ended, or had been cut by the rules. Someone who resigned, was away, went AFK or was kicked before that didn't.

**Calls made.**
- Someone who leaves after a player was cut still counts for that player, and doesn't for anyone who was still in. The places say which: a leaver
  takes the last place open, so one who left later finished ahead. Two who leave between
  the same two cuts share a place, which can only trim a leaver's gain.
- Only the daily limit uses this number. Places, rank points, the hidden rating and Rank Protection still use every opponent.
- It has its own column, `results.rp_stayed`. Rows from before have none, and count all their opponents as they did.
- No new text: the end page's line stays true.
- A match near ten can turn small when people leave. If 1 person in 20 leaves, one that began with 11 real opponents ends small 10% of the
  time, with 12 it's 2%, and with 15 almost never. It stays ranked, and costs points only to someone who already has most of the 40.
