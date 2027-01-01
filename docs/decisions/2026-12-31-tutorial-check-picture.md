# The 1 v 1 tutorial shows how a move is checked (Dec 31)

Eric: "we can say how we use engine checks from multiple devices and our own server together to verify moves and ensure scoring is fair and
accurate ... maybe another visual or small 30 second clip". He said yes to the mockup.

- **Two scenes on a page of its own**, before the ten games: the answers agree; then one is wrong, is thrown out, and our server's own counts.
- **Drawn as the code does it** (`fairplay-duel.ts`): the server compares the two devices' answers and works out its own only when they don't
  settle it, so it isn't a third voter.
- **Nothing on what a wrong answer does to an account:** in 1 v 1 it's only noted on the case page.
- **CSS, no video:** each scene plays once, a tap moves on, and with motion off it shows its last moment.
- **Not in the Handbook:** it never says where the checks run (Eric, Dec 1).
