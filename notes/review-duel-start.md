# Review: PR #1389, the 1 v 1 start (claude/duel-start @ d059ec6a)

Independent, read-only review (Dec 13), effort high. Read: CLAUDE.md, docs/areas/ranked.md, docs/areas/chat.md, the decision note, and
the whole diff (`git diff origin/main...origin/claude/duel-start`), plus the code it leans on (duel-room.ts chat relay, duel-do.ts
socketRefusal, MatchChat, core/chat.ts picks, accounts.ts setChatPicks, the residents' client).

**Verdict: no blocking findings.** Nothing found that breaks a match, gives first-move time away, lets a line around chat's rules, or
loses data. Six low-severity notes below, two of them pre-existing. None needs to hold the merge.

## 1. Timing: checked, holds

- **One rule everywhere.** `tick` sets `startsAt = duelStartsAt(voteEndsAt)` = close + overlayMs + countdownMs
  (packages/chess/src/duel/rules.ts:200, :221). Every 1 v 1 goes through that `tick` with the default `duelRules()`. That covers ranked,
  the town's tables, the test ladder, the Weekly Cup (`fixed`: voteEndsAt = voteAt, so 6.5 s after the round's start) and the bot game
  (BotDuel). The server never passes custom rules, and no other code reads `overlayMs`.
- **Client.** The server's `startsAt` is converted to device time (`localView`, duel.ts:350). The closed-by-the-clock path uses the same
  formula on the converted `voteEndsAt` (duel.ts:483). The offset keeps the quickest sample, so the countdown ends no earlier than the
  server's start: at most one-way latency later, about when the "play" message lands.
- **No early move.** `NetDuel.move` refuses anything but the server's own `phase === "play"` (duel.ts:515). The board is interactive
  and premoves only in play (Duel.tsx:420, :470). The server's `tick` runs before every action. Picks are gated on `open`
  (DuelVote.tsx `cast`/`onDown`), so a drag finished during the flash sends nothing.
- **Bots.** The test ladder's bot moves only in `play` (duel-room.ts:421). The residents' client only greets in `overlay` and moves only
  in `play` (scripts/residents/duel-client.ts:286-293). The bot game's bot thinks only in `play`.
- **Reconnect, background tab, reload.** Everything is computed from `Date.now()` against the stored times. A reload in the middle
  doesn't replay the chime (DuelVote.tsx:107). The chat log is re-sent on connect, so a bubble still within its `readMs` shows again.
  Nothing restarts the flash: it uses a negative `animationDelay`. A late join can't happen, because the game is only made once both
  players are there.
- **Abort and leaving.** `canAbort` covers `overlay` (rules.ts:170). `conductOf` is unchanged, so Abort in the countdown, or leaving
  and missing the first move, is a dodge, decided once as the game ends. No new charge path. The Weekly Cup has no Abort, as before.

## 2. The lines: checked, holds

- The new path is `talk.say(id)` → `MatchChat.say(id)` → `{ t: "chat", say: id }` (duel.ts:247, chat.ts:273). It sends a quick id only,
  never text, so a free-text line can't ride it. The server's relay is unchanged:
  - duel-do.ts:452 `socketRefusal` turns away a guest's or a too-young device's socket;
  - duel-room.ts:701 then checks chat off, a ban, owned packs and the limits;
  - mutes and chat off are applied per receiver (`hears`).
- Bubbles come only from server-echoed lines (`chat.lines(now)`, which drops muted and blocked senders; chat.ts:352). They are dropped
  entirely when chat is off on the device (`talk.off()`, DuelVote.tsx:188). Your own bubble shows only after the server echoes the line,
  so a refused line never shows one. A typed line from the other side can only be a bubble if the server relayed it (typed opt-in,
  `hearsTyped`), which is the same rule as the feed.
- **Cap of 7.** `cleanChatPickList` stops at `maxLines` (core/chat.ts:345). `shopState` returns the cleaned picks
  (accounts.ts:1939), and `chatPicksOf`, `chatPicks` and `chatPicksAfterGetting` all work from the cleaned list. So a stored list of 10
  reads as its first 7 everywhere. See note A on "refuses".

## 3. Cleanup: checked, holds

`DuelVote` is mounted only in `vote` and `overlay` (Duel.tsx:486), so the buttons, bubbles, pawns and countdown all unmount when play
starts, on both screens; the e2e checks this. `DuelVote`, `DuelLines` and `PawnSay` start no timers and no listeners; bubbles end by
the `now` prop. The bot's greeting `setTimeout` checks `disposed` and `end` (duel.ts:737). `MatchChat`'s wake timers are cleared in
`dispose`. A rematch is a new session and a fresh mount, so `chimed` resets.

## Notes (low severity; follow-ups at the director's discretion)

A. **The server cuts an 8th pick silently; it doesn't refuse it.** accounts.ts:1976 `setChatPicks` cleans the list to 7 and saves it
   with a 200. The brief says "the server refuses an 8th". The real effect is small: an app still cached from before the deploy
   (maxLines 10) can add an 8th line, the profile shows 8, and the 8th is gone after a refresh. No data is lost beyond that pick.
   *Fix (optional):* leave as is and correct the wording, or have the profile apply the returned `shop.chat` after a save (check
   whether it already does).

B. **The 7 is hard-coded in the buttons.** DuelVote.tsx:290 has `talk.lines().slice(0, 7)` and `left: (1 + i) * 12.5%`. If
   `QUICK_CHAT.maxLines` goes above 7, lines 8 and up silently miss the start. That isn't hidden in a way anyone would notice, but it
   is a second place holding the number. *Fix:* a unit test that `QUICK_CHAT.maxLines <= 7`, with a comment pointing at the seven
   squares, or slice by `QUICK_CHAT.maxLines`.

C. **The bot game's lines skip the chat-ban check.** In `BotDuel.talk.canSay` (duel.ts:614), a player with a chat ban can still "say"
   lines to the bot. They stay on the device and reach nobody, so this only matters for consistency with "the same limits and lock".
   *Fix:* add `&& !chatBlockNow(now)`, as `MatchChat.banned` does.

D. **The bot game's bubble keys can repeat.** `BotDuel.speak` (duel.ts:727) builds keys from `spoken.length + 1` after
   `.slice(-feedSize)`. Once 30 lines are kept, every new key is "31", so a repeated bubble wouldn't re-animate. The limits allow about
   3 lines in a 6.5 s start, so this can't happen today. *Fix:* use a counter.

E. **Pre-existing, not made worse: a late alarm costs White first-move time.** `tick` sets `turnAt = startsAt` (rules.ts:202), but the
   client can only move once the server's "play" arrives. If the Durable Object's alarm fires late (the Nov 28 note), White's 20 s
   window has already been running for that long. The PR doesn't change this; the countdown is just longer before it. *Follow-up
   (optional):* let the client flip `overlay` to `play` by the clock, as it already flips `vote` to `overlay`. The server's `tick` before
   each move already accepts a move at or after `startsAt`. A move sent a hair early because of clock skew would need the "phase"
   refusal handled by resending once.

F. **Rare: the flash can jump zones.** When the client closes the vote by its own clock (duel.ts:467), `won` comes from the local
   picks. If the other player's last pick reached the server just before the close but hasn't reached this device yet, the server's
   control differs. The green flash and the label then move to the other zone mid-flash, and the chime doesn't replay. This needs a pick
   inside one latency of the close. The old "Timer" line could change the same way. No fix needed unless it shows up in playtests.

Not findings, but checked:
- After the opt-in notice has been seen once, a tap on a grayed line turns chat on with no dialog (`useTurnChatOn`). That is the chat
  field's existing behavior, as the note says.
- If the "Turn on chat?" dialog is open when play starts, it closes with `DuelLines`. This is a small UX nit.
- The CI for d059ec6a was in progress when I looked (chess shards green; unit and e2e running).
