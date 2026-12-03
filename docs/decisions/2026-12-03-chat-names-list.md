# One list for names and chat; staff words; invisible characters; a reset that holds (Dec 3, 2026)

Eric, Dec 3: "a much bigger list of disallowed names and phrases ... the same list for chat and names; reserved staff words; invisible
and direction-override characters refused; a moderator's reset the player can't undo. Mind innocent names ... Drop the rename cooldown
unless it's one line." (`notes/briefs/chat-audit-fixes.md`, PR 2; the review: `review/fable-chat`, items 2 to 4.)

- The list is `text-filter-list.ts`, by kind; names get all of it but the mixed-alphabet rule and the scam phrases (staff words in a
  name are `isReservedName`'s, so an admin keeps them). A reset sets `users.name_held` until a moderator releases it.
- Calls: "Official" isn't a staff word ("StevenOfficial" is an honest handle). "on youtube", "my email", "password" and "login code"
  alone pass (honest chat). "porn" and "penis" are whole words (Pornchai, Pennisi). Blocked by design: Dick, Cock, Heil, Kunt, Anal,
  Fuk. The cooldown is dropped. A number sent a few digits a message goes with PR 1's per-player state.
- Guard: `test/data/common-names.txt`, 8,332 common names never refused. The review's fixes: `2026-12-03-chat-names-review-fixes.md`.
