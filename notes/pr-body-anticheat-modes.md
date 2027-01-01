# A Weekly Cup prize waits while its winner's fair play case is open

**Full lane** (money, fair play, two new columns). Reviewed independently at 941631e; its findings are fixed here.

**The sign-off (`/admin/events`)**
- A prize waits while its winner is in review, pooled or locked, or while the deep check hasn't read all their Cup games. The card says which. The other prizes are paid without it.
- **Pay this prize anyway** pays a waiting one: its own press and confirm, only for the prize and reason the card showed. `event_log` keeps who and why.
- The condition is inside the payment's own statement, so a case opened between the page and the press wins. Checks still running (up to 72 hours) hold the whole sign-off, as before.
- **Each winner's Cup games read alone** (`cupReading`), beside what 999 in 1,000 clean players stay under. "Just under the bar" is a mark for a person and holds nothing.

**Whoever moves up after being paid gets the difference** in coins, and 1st's chest. It replaces our Dec 3 call that paid prizes are final. Nothing is taken back. A person signs it off after every other prize of the event is settled. It's one ledger op for each account and event, ever (`…:up`). When the disqualified player was already paid, the card and the confirm name both players and the extra coins.

**A fault fixed on the way:** a Cup game that settled, or was recorded, after the cron's first look counted as read.

**What players see**
- "Checking" stays on every prize until the last is paid, so a paid winner sees it beside their name until then.
- The Handbook's rule, "Until the prizes are paid they follow the new places; once paid, they stay as they were paid." → "If the prizes are already paid, a player who moves up gets the difference, and the other players keep what they were paid."
- Winners' names were cut to "P…" on the sideways tablet, the small window and the laptop. Each now has its own line and shrinks before it's cut. No box moved (the sideways tablet's coin piles are smaller). [The 8 sizes](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/fd9eee0f08eb2123a80fc7d14580c481433bc07b/stills/cup-page-names.png), [with long names](https://raw.githubusercontent.com/ericmueller21k-gif/chessroyale/fd9eee0f08eb2123a80fc7d14580c481433bc07b/stills/cup-page-long-names.png).

**Stored data:** `event_payouts.unread` and `paid_chest`, filled once for prizes already there (checked ones not signed off go back to their checks); `cup` on a side in a game's `checked`.

**Changed checks (old → new); none guards a rule in `eric.md`**
- `alerts.test.ts`: "Nothing is paid until…" → "No prize is paid until…". `fairplay-duel-detection.test.ts`: `eventDeepCheck(…, true)` → no last argument. `account-data.test.ts`: the two new columns. `handbook.test.ts`: the rule above.
- `events.test.ts`: "pay 1 prizes" → "pay 1 prize". Probe 2, N1 and F3: paid players who move up stay as paid → are owed the difference, and are paid it once. N1, struck again: the event waits for a sign-off → is done by itself. Cleared across two sign-offs: one prize on the second card → as many as it shows.

**Tests** on b17d3e0: server 4,125 passed; app and core 6,381 passed, 4 skipped; `e2e/events.spec.ts` 16 passed (phone and desktop, before merging main); typecheck clean.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvVwKi8PHCK3Q5ZajN
