# Layout fixes 16: Squads and 1 v 1 with real players (Dec 24)

From the layout watch's walks with two real players. Causes, code places and pictures: `layout/AUDIT.md` on claude/layout-audit at 62a7564dc (findings 119 to 123).
Branch `claude/layout-fixes-16` from main. **First, for each one:** read the code comment, `docs/decisions/`, `docs/history/` and `docs/rules/eric.md`. If Eric asked for it
that way, it stays: say so and go on.

1. **119, first:** Squads, "Back to your party": the card for players without a party ("Squads party", "Create a party") shows for a moment, longer on a slow connection, and then your
   party grows out of it. Eric: "Never have random shit flashing between screens." While the app doesn't know yet, it shows what it last knew (your party as it was) or the
   party's own frame at its full size, never the wrong card and nothing that changes size afterwards. The same on a reload and when you open Squads from home with a party.
   Prove it frame by frame, phone and computer, also on a slowed connection.
2. **120, phones:** a draw offer moves the page. With a longer name "Decline" drops to a second row and the chat jumps down 28 to 48 px, its text box cut by the screen's edge. The
   offer keeps one height for every name: a smaller name, or dots at the very end; both buttons always whole and easy to tap. Eric: nothing shifts.
3. **121:** at Rapid 10+5 on 390x664 and 360x640 names are whole in the vote and cut once "10:00" shows. Fit the name for the widest clock from the start, so it never changes
   size mid-game.
4. **122:** home, with your party in line, says "Solo queue: bots fill any empty seat after 8 s". With a party it should say what's true for a party (read the matchmaker's rule
   first), in a whole plain sentence of about the same length.
5. **123, 320x568 only:** the greetings before a 1 v 1 run out of their tiles, and "…'s first move: 19 s" breaks before the "s". Smaller letters, never under 8 px.

#1769 (one shared hook for listening to a store) changes Squads' files and lands today: expect one merge of main. Check every key size, 440 x 786, 1886 x 959, 1536 x 730 and
320 x 568, light and dark; no other box may move. One focused check each for 1, 2 and 3, in existing specs. New words go through t() and the English language files; other
languages are longer: measure, don't count letters. Targeted lane. One before-and-after sheet on `stills/layout-fixes-16`, a decision note of about five lines, PR text in
`notes/pr-body-layout-fixes-16.md` on claude/director-notes (40 lines at most). Rules: `rules-common.md`, `wave2-common.md`.
