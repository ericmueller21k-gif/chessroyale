# Bramble's bubbles: one pawn a battle, the rest for show (Dec 30, 2026)

Eric: "His first pawn is 1 minute. After that it should be maybe every 90 seconds. He should also blow sometimes a queen or a rook, and then
just make it so those always pop… He should be getting about one pawn every game at some point from the honey."

- **What changed:** bubbles at 1:00, then every 90 s. One pawn lands from the first four, one more from the 11th to 13th. If it finds no
  square, every second bubble is a pawn that tries again, so rooks and queens still show. The rest pop, their shapes by `honeyOdds`.
  A honey queen is drawn.
- **Every shape comes from the battle's secret,** no longer the seed, which a screen has and could tell a landing pawn from.
- **The host is asked for a square for every pawn,** landing or not, and for no other piece: everyone can see that one will pop.
- **A battle begun before the deploy** blows a rook where it would blow a queen, which an app still open couldn't draw. In a battle
  begun after it, a page still open on the old code could crash at the first honey queen: admins only for now, and a reload fixes it.
- **Test links:** `?balloon=` makes every bubble that piece; only `pawn` lands.
- **Strength, estimated:** about 0.95 pawns a battle of 8 to 9 minutes, from about 1.2 pawns' worth.
