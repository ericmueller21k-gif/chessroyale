## 1 v 1's start: the vote's result on its board, a 5-second countdown, and your lines from your pawn

Eric, Dec 13 (brief `notes/briefs/duel-start.md`). Branch `claude/duel-start`. Targeted lane plus an independent review (the director's call: the protocol's timing and the chat relay), effort xhigh. CI runs every e2e spec: `RANKED_1V1` changed in `settings.ts`, a shared foundation.

**What changed**
- **The start's timing (rules and server).** A new setting, `RANKED_1V1.countdownMs` (5 s). Play (White's first-move window) starts at `duelStartsAt` = the vote's close + `overlayMs` (the result, 1.5 s, as before) + `countdownMs`. This is one rule for every 1 v 1: ranked, the bot game, the town's bot games, the residents', the test ladder's and the Weekly Cup's. The protocol is unchanged: the view already carries the close and `startsAt`. Abort during the countdown is a dodge, as during the vote. A resident now greets during the countdown instead of at play's start (`scripts/residents/duel-client.ts`).
- **The vote's result, on the vote's board** (`DuelVote` keeps its layer from the vote on, so the pawns are never drawn again). The zone the control belongs to flashes green with the 50 v 50 vote's pick (`.vote-zone.win`, the "select" sound). The zone is chosen by the control's name: Bullet 2+1 is Bullet's, Blitz 5+3 is Blitz's. Its label shows the control and the other zones fade. The line under the board (on a computer, the chip in your strip) shows the control, for example "Blitz 3+2". Each pawn stays where it voted. This replaces "Timer: Blitz 3+2" over the board. There is no roulette: the vote's rule never picks at random, so the case Eric described doesn't happen.
- **The countdown.** The zones fade and each pawn glides to the left end of its own third rank (White's a3, Black's h6). Then 5, 4, 3, 2, 1 show in the board's middle, using Dash's count (`.cc-num`'s pop, big to small) at about two thirds of its size: black in the light theme, white in the dark one.
- **Your lines.** During the result and the countdown, your picked quick lines are buttons along your third rank, one per square after your pawn's (b3 to h3 from your side), clear of the zones and the countdown. Tapping one makes your pawn say the line in the town's speech bubble, sized with the board. The other player's lines come from their pawn. The lines go through the game's own chat (`DuelTalk` over `MatchChat`), so its relay, limits, mutes, bans and reports all apply, and the line also shows in the chat box. The buttons show grayed when a line can't go: for a guest, a device marked too young, chat's opt-in off (a tap then asks to turn chat on) or chat off on the device (which shows no bubbles either). The bot game has no chat, so the lines stay on the device under the same rules, and the bot greets once ("Good luck!" or "Have fun!"; `RANKED_1V1.bot.greetMs`, `QUICK_CHAT.botStartChance`). Everything goes when play starts.
- **Lines 10 → 7** (`QUICK_CHAT.maxLines`). The defaults are trimmed to good luck, have fun, nice move, wow, oops, GG and thanks; the crowd's three plans left the defaults and anyone can still pick them. A stored list of more than 7 is read as its first 7, so no migration is needed. The profile shows "n/7".
- **A spectator** (the town's watch) reads "Blitz 3+2 starts in 4".

**Player-visible changes**
- After the vote, the winning speed's zone blinks green three times with the pick sound, and the line under the board names the time control.
- A 5-second countdown in the middle of the board before the first move.
- Your 7 quick lines show as buttons on your side of the board until the game starts. Your pawn says the one you tap in a speech bubble, and your opponent's pawn says theirs.
- The profile's quick chat allows 7 lines (was 10).
- The Handbook's 1 v 1 section gained one sentence about the countdown and the lines. The internal handbook has a "The start" bullet.

**Stills** (branch `stills/duel-start`; every key size, light and dark, then frames from the vote's close with real taps):
- `sheet-result-dark.png`, `sheet-result-light.png`: the result, every key size (Bo's "Good luck!" from his pawn in Bullet's zone; Blitz's zone flashing).
- `sheet-count-dark.png`, `sheet-count-light.png`: the countdown's "4", every key size, both pawns at their talk spots with their bubbles, and Ann's buttons grayed by the 3 s wait.
- `frames-phone-dark.png`, `frames-phone-light.png`, `frames-laptop-dark.png`, `frames-laptop-light.png`: frames from +0 ms to +6.3 s after the close. They show the flash's blinks, the glide, 5 to 1 with each digit's pop, and a bubble arriving and leaving.
- `phone-result-dark.png`, `phone-countdown-light.png`: a phone at full size.
- (The "tablet across" cell's black bands are the emulator's: every screen shows them at that size.)

**Proof:** `npm run typecheck` passes. Unit tests: core, app, and the touched chess and server files (301 files, 4,416 tests) pass. Local e2e (phone): `ranked-1v1.spec` "two players: one tap…" (the result and countdown checks) and the new "the start (Eric, Dec 13)…"; `lobby-chat.spec:59`; `chat.spec` "quick chat picks…" (desktop). All pass.

**Changed checks (old → new).** Two guard tests were edited (`docs/rules/eric.md`). Their guarded checks are unchanged, but the director should confirm with Eric:
- `e2e/chat.spec.ts`, "quick chat picks in the profile…" (guards "Chat never shows over or above the board"; its guarded check, nothing of a new line outside the box under the board in the 50 v 50, is unchanged): the defaults went from 10 lines to the 7 above; the count from "10/10" to "7/7", after one taken out from "9/10" to "6/7", and full from "10/10 picked" to "7/7 picked"; the phone takes out "Oops…" instead of "Trust the crowd"; the computer's picks went from 9 of 10 to 6 of 7, adding "Defend the king!" so the "plans can't go to All" check still has a plan; the title says "n/7".
- `e2e/ranked-1v1.spec.ts`, "two players: one tap to queue…" (guards "Tap a vote zone and your pawn goes there"; its tap check is unchanged): the watch for "Timer: Blitz 3+2" in `.dv-overlay` became a watch for the middle zone's flash, its label "Blitz 3+2", the line "Blitz 3+2", and the countdown's 5 and 1. The close's timing is measured to the flash's label instead of the Timer line. `waitForPlay` waits 30 s (was 25) for the 5 s countdown.
- `e2e/ranked-1v1.spec.ts`, "nobody to play…" (no rule; director, 774d614e): the wait for the bot game's first move went from 15 s to 20 s (vote 10 + result 1.5 + countdown 5 = 16.5 s).
- `e2e/lobby-chat.spec.ts`, "typed chat (Nov 7)…" (no rule; director, b55eb993): the lobby's quick lines counted 10; now `QUICK_CHAT.defaultLines.length` (7), read from the setting.
- `e2e/lobby-chat.spec.ts:59` (no rule): Bo's team-only line in the lobby went from "Defend the king!" to "Nice move!" (the plans left the defaults).
- Unit: `core/test/chat.test.ts` (the cap 10 → 7, the defaults; a pack's fill test's starting picks went from 8 to 5); `app/test/chat.test.ts` (Solo 50 v 50's team line "trust-crowd" → "wow"; the bots' chatter is checked as free lines rather than defaults, since the crowd lines left the defaults); every start time in `duel-rules`, `duel-room`, `duel-do`, `test-ladder`, `town-tables` and `bot-draw-offer` adds `countdownMs`.
- Added: the countdown's rules and the Abort-as-dodge (`duel-rules.test.ts`, `duel-room.test.ts`); the start's steps and the result's zone, and online lines as pawn lines (`app/test/duel.test.ts`); the bot game's lines and greeting (`app/test/bot-draw-offer.test.ts`); e2e "the start (Eric, Dec 13)…" (the lines a square each on the third rank, clear of the zones; a real tap; the bubble over the pawn on both screens and in both chats; the wait; Bo's opt-in off: grayed, a tap asks to turn chat on; all gone at play).

**Eric's rules:** "Chat never shows over or above the board" (Nov 4) now has a named exception, from Eric's own words of Dec 13: the pawns' bubbles in the 1 v 1's start (added to `docs/rules/eric.md`). The director should confirm it with Eric. "Tap a vote zone" holds (unchanged). Every key size checked by eye: the idea holds in each.

**Docs:** `docs/decisions/2026-12-13-duel-start.md` (the director's calls and mine); `docs/areas/ranked.md` ("the start"); `docs/areas/chat.md` (picks, the start's lines); `docs/rules/eric.md`; the Handbook and the internal handbook.

**Calls made (in the decision):** where the pawns stand (in their zones through the result, then at the left end of their third rank), and the buttons one per square, b to h. The line also shows in the chat box: the bubble adds to it and is never the only copy. Who can send matches the chat's own quick lines. The bot greets, and a resident greets in the countdown. The Weekly Cup has no zones. The classes start `dv-sx-` (a first try used `dv-result`, the result card's class, which drew the card over the board).

**Review (independent, read-only; notes/review-duel-start.md):** no blocking findings. Timing, the chat relay and cleanup hold. Low notes
left for a follow-up: the 7 is written in DuelLines rather than read from `QUICK_CHAT.maxLines`; the server quietly keeps the first 7 of a
longer list rather than refusing it; the bot game's device-only lines skip the chat-ban check (consistency only); a late server alarm eats
into White's first-move window (pre-existing).
