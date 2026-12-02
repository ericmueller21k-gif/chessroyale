# Rank Protection: the pooled new account's queue tell (Dec 2, 2026)

The #1139 delta 2 review's "Rank Protection" section; brief `notes/briefs/rank-protection-pool-tell.md`.

- **The tell:** a pooled ticket counted no rated games, so a pooled account with fewer than 10 met a resident at once, while an honest
  new account alone with a resident waits `crossAfterMs` (20 s). A cheater pooled in their first ten games saw their search go from
  20 s to instant.
- **The fix:** a pooled ticket keeps its games (a resident's still counts none: a resident is established whoever it meets). A resident
  takes a pooled new account after `crossAfterMs`, as it takes an honest one, but whatever else the resident could do (queue.ts
  `residentTakes`, through a new `anyKind` hook on core `pairUp`). The usual test (the resident has nobody of its own kind in range)
  would strand a pooled new account in any busy queue, since the pooled meet nobody but the pooled and residents. The pooled player
  still meets their own kind first (another pooled new account in range).
- **Call: what's left is who is in line, as D3 named.** With the same rules, a pooled player's wait now matches an honest player's in a
  queue of residents. It still differs from an honest player's in a queue full of people, in both directions:
  - When honest new accounts are in range (most of the queue at launch), an honest new account meets one at once, and a pooled one waits
    20 s for a resident unless another pooled new account is in range.
  - In a busy queue with no new account in range and no established player alone, an honest new account waits past 20 s for the range
    to reach one, and a pooled one meets a free resident at 20 s.
  Removing the first would need residents to stand in as new accounts whenever an honest new account is in the pooled one's range: more
  rules in pairUp, and residents meeting new accounts at once, which Rank Protection keeps apart. Not built; the director's call.
- **Wording:** `rank-protection.ts` and fairplay.md no longer say a pool match's victim is "often an honest player released later". The
  crowd's one look frees few part-time engine users (87 and 91 in 1,000), so most pool-match victims are engine users waiting for a
  person, and the crowd listing pays them as a banned player's victims too. That's harmless while pooled players stay off the
  leaderboards and a later ban holds their results.
