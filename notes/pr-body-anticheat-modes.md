# A Weekly Cup prize waits while its winner's fair play case is open

**Full lane** (money, fair play, one new column). An independent review follows. No player-visible text is new.

**The sign-off (`/admin/events`)**
- A prize waits while its winner is in review, pooled or locked, or while the deep check hasn't read all their Cup games. The card says which. The other prizes are paid without it, and the event stays open until the last one is decided.
- **Pay this prize anyway** pays a waiting one: its own press and confirm, only for the prize and reason the card showed. `event_log` keeps who and why, written with the payment.
- A case that closes clean frees the prize with no other step. The condition is inside the payment's own statement, so a case opened between the page and the press wins.
- Checks still running (up to 72 hours) hold the whole sign-off, as before.
- **Each winner's Cup games read alone** (`cupReading`): evidence, what 999 in 1,000 clean players of real games stay under, and the bar. "Just under the bar" marks a winner past that number or at a watch. It holds nothing.

**A fault fixed on the way:** a Cup game that settled after the cron's first look counted as read, though the deep check was never asked for it. A new test shows it on the old code.

**What players see:** the event's page shows no Checking or Paid word while only some prizes are paid; its space stays. "Checking" beside one name would have pointed at that player. A paid winner still gets their own note as soon as they're paid. The page in the 8 key sizes: [sheet](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/07e45fcc9ba5b632fa0f9a47f2ef897db54900fc/stills/cup-page-some-prizes-paid.png).

**To know before merging**
- Paid prizes stay as paid. If 1st waits and is disqualified later, 2nd moves up but keeps 2nd's coins and gets no chest. The confirm says so.
- The honest numbers are from `reports/anticheat-real.md` (highest over 30 games, so high for a 7-game Cup). Measure them again if the 1 v 1 check's evidence changes.
- `claude/after-caught` adds one line at the top of `advancePayouts`' loop; whoever merges second keeps it.

**Stored data:** `event_payouts.unread` (default 0; set once for checked prizes whose note says games went unread), and `cup` on a side in a game's `checked`.

**Changed checks (old → new)**
- `alerts.test.ts`: "Nothing is paid until a person signs it off." → "No prize is paid until a person signs it off." (some may be paid already). The digest's line also counts the prizes left and those held.
- `fairplay-duel-detection.test.ts`: `eventDeepCheck(…, true)` → `eventDeepCheck(…)`; that argument was the fault.
- `events.test.ts`: the confirm's "pay 1 prizes (24,000 coins)" → "pay 1 prize (24,000 coins)".
- `account-data.test.ts`: `event_payouts`' pinned columns gain `unread` (a flag about the check; the account's export and deletion are unchanged).

**New checks:** seven in `events.test.ts`, two in `fairplay-duel-detection.test.ts`.

**Tests** on 941631e: server 4,118 passed; app and core 6,380 passed, 4 skipped; typecheck clean.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvVwKi8PHCK3Q5ZajN
