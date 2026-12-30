# Review: Back sweep 2 (claude/back-sweep-2, 01777df69)

Read-only, about 30 minutes, no fuzz marathons, no waiting on CI. Read `notes/briefs/rules-common.md` first, then the PR body
`notes/pr-body-back-sweep-2.md`, `docs/rules/eric.md` ("Back goes one screen back"), and the difference `origin/main...01777df69`.

The rules it must hold:
- Back goes one screen back, everywhere, as the phone's own back gesture does. A window over a page closes first, one at a time.
- Back never leaves a running game or a lobby, however it was opened (a link too). A finished game's page it leaves, to the page the game
  began from, or home. It never leaves the site from inside a game, a queue or a lobby.
- A window that was closed never opens again by itself (Eric, Dec 30).

Look hardest at:
1. History steps left behind or used twice: open and close windows fast, two at once, a window closing as the game ends, a match found while
   a window is open, a reload in the middle, Back pressed twice quickly.
2. A player trapped: any page where Back does nothing and there's no plain button out. A game whose server doesn't answer. A player cut
   from 50 v 50 or knocked out of Squads.
3. "The page the game began from": what if that page is gone or not allowed now (signed out, a town that closed, an event over)?
4. Accidental leaving: nothing in here may resign, give up a seat or mark a leave without the question that was there before.
5. The changed check in `tutorial-kit.spec.ts` and every new check: does each fail without its fix? Try the two or three that matter most.

Answer the director with: merge / not yet, then each finding with the file and line, how to see it, and how bad it is for a player.
