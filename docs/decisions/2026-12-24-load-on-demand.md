# Champions, the two-board match and the trade page load when needed (Dec 24, 2026)

Every visitor's first download held all seven champions, the two-board match and trades. Each now loads when it's needed. The main
file went from 2,513 to 2,202 kB (878 to 760 kB gzip).

- Each champion is one file. A battle waits for the one you wear, so he's there from its first picture.
- If his file fails twice, or takes 10 s, the God King stands in for that whole battle, so the figure never changes in the middle.
  It's asked for again at the result. A two-board match's own Try again keeps the figure it opened with.
- The device remembers who you wear, so a reload into a battle asks for him before the account answers.
- Santa's match keeps its 2 kB in the main file: moving it isn't worth the code.
