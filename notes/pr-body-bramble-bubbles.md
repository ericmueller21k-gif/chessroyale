# Bramble's bubbles: one pawn a battle, the rest for show

**What players see** (admins first: Bramble isn't live for everyone)
- His first bubble comes at 1:00 of battle time, then one every 90 seconds. The honey meter fills over the right time for each.
- One pawn lands a battle, from one of his first four bubbles. If it finds no square, every second bubble after it is a pawn that tries again, with rooks and queens still showing between. In a long battle one more lands, from the 11th to 13th. Never a third.
- Every other bubble pops: a pawn 40%, a rook 20%, a queen 20%, a knight 10%, a bishop 10%. A honey queen is drawn (no taller than the rook, so on a phone she clears his honey meter), and the honey rook has wider battlements.
- Text: the boss menu says he "blows honey bubbles that can land as a pawn" (was "…as his pieces"; English only, as every line there). The internal handbook's block has the new rules. His three lines about landing a rook are gone, since none lands.

**Under it**
- Every shape, and which bubble lands, comes from the battle's secret. It was the seed, which a screen has and could tell a landing pawn from.
- The host is asked for a square for every pawn, landing or not, and for no other piece, which everyone can see will pop.
- A battle begun before the deploy goes on. It blows a rook where it would blow a queen, which an app still open couldn't draw. In a battle begun after it, a page still open on the old code could crash at the first honey queen (admins only for now; a reload fixes it).
- `?balloon=` makes every bubble that piece, and only `pawn` lands.
- Strength, estimated with no sim: about 0.95 pawns a battle of 8 to 9 minutes, from about 1.2 pawns' worth.

**Changed checks, old → new** (none guards a rule in `docs/rules/eric.md`)
- `chess/test/bramble.test.ts`: one a minute → 60 s, then every 90 s. Lands `landPct`, at most `landMax`, never a queen → one of the first four, one of the 11th to 13th, never a third. Shapes p, n, b, r after a landing → p, n, b, r, q from the secret. New: no square (pawns every second bubble, all shapes between, one lands soon after a square opens), a queen's bubble, a battle begun before.
- `server/test/bramble-lobby.test.ts`: the secret is set before his move is asked for, not after. The no-secret check also looks for `queens` and `landed`. New: a queen's bubble asks for nothing and pops.
- `app/test/bramble.test.ts`: four honey pieces → five.
- `app/test/bramble-show.test.ts`: the meter over a minute each → a minute, then 90 s (half at 1.75 min, full at 2.6, 0.4 at 1.6).
- `e2e/bramble.spec.ts`: also checks the bubble's shape (a queen pops, a pawn lands) and that it's clear of the honey meter.
- `king-save-altered.test.ts` and the boss kit: unchanged, passing.

**Lane:** boss. Stills, with every key size: branch `stills/bramble-bubbles`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs25gctDvsWjn5fzNy
