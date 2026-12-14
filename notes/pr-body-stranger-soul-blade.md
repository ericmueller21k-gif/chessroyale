## The Stranger's Soul Blade: his third ultimate (built, on no floor yet)

Eric, Dec 13: "he takes one of his knights or bishops … stabs it with his sword and it gets absorbed into his sword … jumps over to one of
your rooks and does a multi-hit combo on it and kills it … once per game … don't add that to the actual [floors]."

Boss lane (it also changes `POWER_TEST_SWITCHES`, so the PR's e2e runs every spec). Branched from main after #1396 and #1401; main merged in.

### What changed
- **Rules** (`bosses/stranger.ts`, his sheet's `soulblade` step, Gravity Well's kind): once a battle (`bladeMax`), warned once his meter is
  full and he has a bishop or knight and you a rook; at the start of his turn his piece and your rook leave the board, then his move.
  Pairs: his bishops before his knights, never one that leaves a king attacked, him without a move, a dead draw or a promotion handed to
  him; never while his king is in check (it waits). The host's engines pick the pair best for him; the server lands only a pair on its own
  list, else its first (changed from the brief's "nothing": the scene needs a pair). His meter doesn't count his own piece as a loss.
- **Where:** `soulblade` in `bossFloorUltimates`' words, on no floor. Test switch `?power=soulblade` (solo and an online raid), which
  starts with his bishops developed (`SOUL_TEST`).
- **Scene** (`soulView`, 8.6 s after its banner): his hop to his piece, a blade in, lifted, the other blade in, torn in two (the board's
  own drawing cut along a tear), each half drawn into its blade as light, the blades blazing, his leap to your rook, three hits and a heavy
  two-blade strike, the rook shattering, his hop home. His new frames and blade glow, seven sounds of his own, the music dip.
- **Lines:** 4 as he lands by his piece, 4 as the rook falls (a new `lineLater`: a moment's second line), never the same twice running.
  Banner "SOUL BLADE!" ("He trades his bishop for your rook"); dock "Rook traded." (12 characters).
- `hisLoss` now reads only the crowd's move, so a power's change at that ply never plays his block.
- Docs: `docs/decisions/2026-12-14-stranger-soul-blade.md`, `docs/areas/bosses.md`, the internal handbook. Not the players' Handbook.

### What players see
Nothing yet: no floor brings it. With the test link, the scene above. Frame times at a quarter CPU on a phone: 95th 16.8 ms, worst 33 to 67 ms.

### Checks (none changed or removed)
- Added: `packages/chess/test/stranger-soulblade.test.ts` (12: bishop first, legality, waits, once a battle, the server's list, the start);
  an online raid in `stranger-lobby.test.ts`; `soulblade` in the boss kit's `KIT_EXTRA_TESTS`; Soul Blade's sets in `boss-lines-count.test.ts`;
  `e2e/stranger.spec.ts` "his Soul Blade" (stages in order, stalls excused only by `watchFrames`, both pieces gone, both lines, the shatter sound).
- Ran: typecheck; the impact map's 9 unit files (226 tests); the new e2e on phone and computer, green.

### For Eric
GIFs at real speed (phone, computer), key frames, key-size sheets and a WAV of its sounds: branch `stills/stranger-soul-blade`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuhtPJv6T48FYiWRiJ
