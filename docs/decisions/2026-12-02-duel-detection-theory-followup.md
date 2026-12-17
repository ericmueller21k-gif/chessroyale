# 1 v 1 opening theory: the review's follow-ups (Dec 2, 2026)

The review of #1131 (`review.md` on `review/duel-detection-theory`) found no blocker and five smaller things. Brief:
`notes/briefs/duel-detection-theory-followup.md` on the director's notes. This PR does all five.

**1. No chance match lets a move leave theory unscored.** The review walked every position reachable from the start through the set and
found one position outside it whose 32-bit hash matched a member (…6.O-O Nge7 7.Ne5 in the English, against a French line), so White's 7th
move was never scored. `pack` now walks the same closure (every legal move from every member reached from the start) and picks the FNV
starting value, from the standard one up, under which none of the positions one move outside the set matches a member's hash. It's stored
as `THEORY_DATA.basis` and `theoryHash` reads it. A game leaves theory only into one of those positions, so a chance match can no longer
let a move through. The set stays 32-bit and the same size. The call: we kept 32 bits and chose the starting value rather than widening the
hash to 48 bits, because it keeps the stored set and every reader unchanged. The walk reaches all 14,887 members and 474,403 positions one move outside them. The standard starting value had the review's 3 matches;
the next one up (`0x811c9dc6`) has none. The review's line now leaves theory at 7.Ne5, which is tested.

**2. The set rebuilds exactly from the repo.** The masters crawl now asks the explorer for games up to a fixed month (`until=2026-06`,
`UNTIL` in the builder and `THEORY_DATA.until`), so its answers don't change as the database grows. The call: June 2026 rather than last
month, so games still being imported for recent months can't change it. The kept masters positions are committed gzipped in
`packages/chess/data/theory-masters.txt.gz` (written by `build-theory.ts masters`), and `pack` builds the set from that file and the named
openings' TSVs alone, at the bar the file records (500). The crawl kept the explorer's limits: one request at a time, a 250 ms pause, a
full minute after a 429. The re-crawl asked 10,187 positions in about an hour and kept 10,187, the same positions
as the set shipped in #1131: every one of the 14,887 hashes matches, with none missing. So the sim's real-games input
(`packages/sim/data/theory-real.json`, built on Dec 1 from the same positions) stays as it is.

**3. Late numbers clear an old side.** `lateNumbers` worked out what's still missing as the stored count less the plies filled. A side
stored before theory was left out counted its theory plies as missing, and those are never listed now, so it never cleared. It's now the
plies still listed less those filled. Levels stored before the deploy aren't worked out again by the deploy: after it, press "1 v 1
level" (`duel:weigh`) once on the case page of each player with a 1 v 1 level. The call: we left it manual rather than adding a one-time
pass, because that needs a stored marker, and pre-launch only Eric's test accounts play ranked 1 v 1.

**4. The cap counts from the book as before.** `duelJudgePlies` counts its `maxPlies` (160) from the book as it did before theory and then
leaves the theory plies out, so theory only takes plies away. Before this, a game longer than about 168 plies could have a few late plies
scored that weren't before.

**5. The sim's careers each have their own stream.** A career's stream was seeded by `seed + pool`, so (1201, short) played the same
streams as (1202, long). It's now `seed`, the pool and the place each times its own constant, XORed, and the sim stops if two careers ever
share a stream. We reran the pooled report on GitHub's runners (80 shards, merged; a temporary workflow, removed). Every career
has a new stream, so this is a fresh draw of the same people, and it's what the code in the repo now writes. Held-out steady players
come out at 6.8 per 1,000 (5.0 to 9.3) against 5.5 (3.9 to 7.7) before, and the prep kind at 2100 at 415 (387 to 443) against 445.
Engine users in range within 5 games are 98 to 100% as before. Every change is inside the ranges' overlap, so it's the draw, and the
bars stay. The opening theory section is unchanged (it comes from the real games), and the paired theory numbers in
`2026-12-01-duel-detection-theory.md` stand: pairing never depended on the overlap.
