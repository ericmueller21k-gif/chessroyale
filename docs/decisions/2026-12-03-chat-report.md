# Report what a player typed, from their profile (Dec 3, 2026)

Eric, Dec 3: "keep it on … we just need to add report options for a players name everywhere … add a report button there with chat as an option no?"

- The profile's Report sheet gets "Something they typed in chat". The server attaches the player's last 10 typed lines of the last 30 minutes (settings) from the rooms' memory: the global chat, the town, and the match the profile was opened in. The request's words are never used.
- Cheapest design: nothing is written per chat line. Only the report row stores the lines (`reports.lines`), after its other checks pass.
- Only typed lines are kept, and only lines that reached the reporter's channel. Signed-in reporters only, not on a young device.
- A chat report is counted apart, so a cheating report doesn't use it up.
- A quiet Discord line gives the count waiting, never the words. Remove on the review page takes down a global chat line.
