# Crowd: the queue and the chat fit, and 40 px taps on touch screens

From the Crowd 50 v 50 playtest (`claude/playtest-crowd-stills`, findings 1, 2, 6 and 13). Branch `claude/crowd-queue-chat`.

## For players
- **End page (and any page's chat):** tapping ⋯ shows the options whole inside the chat's box, and the box keeps its size (205 px on a
  computer, 225 on touch). Before, it shrank to 45 px and everything under it jumped up 160 px. A name's menu and "chat off" hold it too.
- **Queue, computer (1366, 1920):** "View profile ›" has its own line in the small card, under "50 v 50 · Unranked". The lobby chat's
  "Everyone here · teams come with the match" wraps to two lines instead of being cut.
- **Queue, phone:** opening the quick lines keeps the chat's box (183 px at 390 × 844). The lines scroll inside it, and the page no
  longer runs past the screen. 360 × 640 and 900 × 700 now fit with no scroll. On short screens the chat is a fixed 124 px, gaps are
  8 px and the grid is capped by the height. "Keep me in the queue" is whole at 360.
- **Match on touch screens (`hover: none`; « » and power-ups in a 50 v 50 only, since boss rows are laid out to the pixel):**
  - the chat and scoreboard headers are 40 px tall, so Black / White / All / Chat, ⋯ and the fold arrow are 40 px or more;
  - quick chat, emoji and Send are 40 px, and « » are 44 × 40;
  - the power-ups and Team / All look the same but each has a 40 × 40 tap box (power-ups spaced 14 px);
  - a phone's gear keeps its 36 px box (Eric's guard, `match-menu.spec.ts`) and gets a 44 × 44 tap box around it.
  - The board's size and place don't change at any size, folded too. The box under it gives up 20 px (about one scoreboard row).
- Computers with a mouse keep their sizes (only the queue card and the end page's chat change there).

## Checks
- Added to `e2e/lobby-chat.spec.ts`, "two players in a Default queue…": opening Bo's quick lines leaves the chat's box the same, the
  field inside it and the page within the screen. Locally: chat, panel, crowd, match-menu and lobby-chat (phone), home-layout
  and front-door (desktop) all pass.
- Changed or removed: none. The same test's "on a phone it keeps its size" as the bots fill still passes: the short-screen chat is a fixed size.

## Not done
- At tablet across, the queue's chat sits a scroll below the lobby, as before (that layout puts it under the lobby). The report's
  overlap there didn't reproduce: that layout hides the small card.

Stills (before and after key-size sheets for every step): branch `claude/crowd-queue-chat-stills`, `stills/`.
Lane: targeted (CSS plus a small hold in `QuickChat.tsx`). Decision: `docs/decisions/2026-12-17-crowd-queue-chat-fit.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvHUyRMubsBQ3JCXEU
