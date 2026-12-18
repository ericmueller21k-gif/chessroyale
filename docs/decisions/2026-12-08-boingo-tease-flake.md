# Boingo's crate test: check the tease against the server's roll (Dec 8, 2026)

- **What broke:** main's run on 31082877 passed `e2e/shop.spec.ts` "Boingo's Boss Crate bought in his Funhouse …" only on its retry. The
  first attempt failed at "it teased (?tease=shoot)". Its page snapshot shows why: that opening rolled Fischer Random (Boingo's Pogo in
  Gold Leaf, through the second strip). A boss crate lands on Fischer Random 2% of the time (the Beta Crate's strip).
- **The game is right:** a Transcendent landing never teases (`rollTease`: only a box landing teases, and a rider landing plays as one).
  The `?tease=` switch only picks the way when the landing can tease. The server takes no test switch on a boss crate's roll
  (`openBossCrate`), so the test can't force a box.
- **The call:** the test reads the roll from the server's answer to its open. It must tease exactly when the strip lands where a tease can
  play. On Fischer Random it must show Transcendent's banner and no tease. Nothing is skipped or loosened: each run checks the rule
  for the roll it got. The server and the game are unchanged.
