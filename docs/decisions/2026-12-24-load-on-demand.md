# Champions, the two-board match and the trade page load when needed (Dec 24, 2026)

Every visitor's first download held all seven champions, the two-board match and trades. Each now loads when it's needed. The main
file went from 2,513 to 2,202 kB (878 to 760 kB gzip).

- Each champion is one file. Only a boss battle waits for the one you wear, so a 1 v 1 or a 50 v 50 never does.
- A failed file is asked for again by another address (`stale.ts` `afresh`, as the words are): Safari and older Chromium never ask the
  server for the same one again, so he stayed away until the page loaded again. The page only loads again for him after a deploy.
- If his file fails twice, or takes 10 s (3 s once an online battle's clock runs), the God King stands in. The figure a battle opens with stays until its result, even if the
  file comes or you pick another on another device. A two-board match's own Try again keeps it too.
- The device remembers who you wear, so a reload into a battle asks for him before the account answers.
- Santa's match keeps its 2 kB in the main file: moving it isn't worth the code.
