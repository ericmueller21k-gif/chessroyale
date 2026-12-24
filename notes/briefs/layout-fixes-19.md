# Brief: layout fixes 19 (five small ones)

Read first: `rules-common.md`, `wave2-common.md` here; findings 107, 115, 122 in AUDIT.md on `claude/layout-audit` and the picture
`layout/found/2026-12-24-main-left-of-106-to-125.png` there; the area pages your files belong to; `.claude/LESSONS.md`.
Branch: `claude/layout-fixes-19`, from main.

**Eric's rules here:** smaller text over bigger boxes; containers keep their size and place; nothing hidden behind another tap; nothing covers
words, buttons or numbers.

1. **122:** a Squads party is searching: on a friend's home the gray line over PLAY says "Tap a game mode to get started". Show the line the
   leader gets ("Bots fill the empty seats in your lobby after 8 s"), or the one the app has for "your party is searching". No new sentence
   if an old one fits.
2. **115, what's left:** the chat in a lobby you made, on a phone: a message may have 80 letters, only 25 to 35 show, and nothing opens the
   rest. Wrap it, as the match's chat does. The box keeps its size; older lines go up.
3. **107, what's left:** the tower clerk's bubble covers the top half of his name tag. The simpler of the two: the tag waits while he talks,
   or the bubble stands above it. Check the other town keepers with the same bubble.
4. **Auto Chess on a computer says "Chat is off" while your account is still loading** (`chatOn()` in `chat-on.ts` reads a profile that isn't
   in yet as "off"). While it isn't known, say nothing false: the box at its size, its words when they're known. Look at who else reads
   `chatOn()` (the 50 v 50, Squads, the 1 v 1, the town) and fix it at the one place.
5. **The first seconds after a deploy.** Seen on the live site Dec 24, about 14:20Z: a script file was answered with a web page ("Expected a
   JavaScript module, got text/html"), and /privacy and /terms showed only 72 and 45 letters after 2.5 s. A minute later all was right. Find
   out first, before any change: what does a player see at that moment, and does the page get itself right (`lazyGroup`, what App.tsx does when
   a part won't load, the version check)? Make it happen locally by answering one hashed file with index.html for 5 s, then the right file. If
   it recovers by itself within a few seconds, write that down and change nothing. If not: the least code that does, never a loop of reloads.
   Never test this on the live site.

**In flight:** #1785 back into a match (App.tsx, AutoChess.tsx, match-wait.tsx, account.ts), #1786 fits (QuickChat.tsx, Home.tsx, styles.css,
Town.tsx), #1762 sign-up (App.tsx, account.ts, QuickChat.tsx), layout fixes 17b (end pages, raid chat). Small changes in those files, and say
where they touch.

**Proof:** a check for 1 to 4 in the spec that covers each area, failing on main first; the key-size sheet of each changed screen, light and
dark. New sentences through t() and the English files. Report the full sha and the PR text (`notes/pr-body-layout-fixes-19.md`) to me; don't
open the PR. The layout watch looks before it merges.
