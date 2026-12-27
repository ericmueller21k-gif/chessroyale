# You're never charged a price you didn't see

The review of #1673 found that a Shop page left open over a price change showed 500 coins and paid 800.

- **Every coin buy sends the price the page shows.** The server still charges only its own. If they differ it charges nothing and answers 409 with
  "The price is 800 coins now. You weren't charged." The window, the button behind it and the next buy then use the new price.
- **One check for champions, crates, the bundle and keys** (`otherPrice`), as they share one path. The board keeper, the Forge and God King effects
  buy another way and don't send a price yet.
- **A retry is answered first.** A buy that went through at the old price stays bought at that price.
  A buy refused for its price keeps its request id, so a first try that lands late isn't paid for twice.
- **A buy that sends no price still goes through.** Only a page opened before this change does that.
- **A champion's buy also says which champions its odds are for** (Dec 27). Others than those on sale, or none: nothing is charged, and the window says
  to reload, with Reload in Buy's place.
- **The last champion:** when a buy's retry overlaps its first try, the server looks for that buy once more before it says you have them all.
