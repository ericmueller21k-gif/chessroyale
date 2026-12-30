# Settings never moves as it loads (Dec 30, 2026)

The friends section came in with the friends list, above How to play, and pushed the page down under a press: the press was lost
(`walkthrough.spec.ts`, "Show the walkthrough again", retried on #1941). Eric's rule: nothing hidden, nothing shifts.

- **FRIENDS** is there from the first draw at one height, greyed until the list comes, and stays greyed without one. A guest sees the
  same greyed controls, with today's sign-in line at the foot, whose room everyone's page keeps.
- **ACCOUNT** is about 400 px taller for a guest than signed in, too big a hole to keep for everyone. So until the account is here it's the
  page's last section ("Loading…"), and what's below it comes in with it: nothing on screen moves.
- **THE APP**'s line keeps the longer text's room, as the browser's install offer comes late.
- A friends setting that isn't saved says why in the floating note, not in a line that pushes the page.

Check: `e2e/friends.spec.ts`, "Settings never moves as it loads".
