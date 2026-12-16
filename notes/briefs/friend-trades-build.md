# Friend trades: BUILD (Eric, Dec 16: "Is friend trading live?? If not let's start the build"). Opus, xhigh, ALONE. FULL LANE.
Branch: claude/friend-trades from main. Read notes/briefs/friend-trades.md on branch claude/director-notes first: it holds Eric's words
and the agreed shape (Dec 14). This brief adds the build order. Eric hasn't picked the UI yet, so the screens come last, from his pick.

## Order
1. **Design note + mockups (about the first hour). Report them, then keep going on step 2 without waiting.**
   - `docs/decisions/2026-12-16-friend-trades.md` (at most 250 words): the shape as built, the holds and their numbers, what's never
     tradeable, the legal call (allowed; crate buying off in Belgium as agreed; decide the Netherlands and write why), and the switch.
   - Mockups as plain HTML in `notes/mockups/` style (see the existing ones on claude/director-notes for the look). Two options for
     where a trade starts and how the trade window looks, each on a phone (390 x 844) and a computer (1366 x 768): the trade window
     (your items | their items, Ready on each side), the final "Trades are final" screen listing exactly what each gets, and a gift
     (one way). Use the game's real look (fd-* sheets, our pixel icons, our item art) and docs/rules/writing.md for every word.
     Push PNGs to a branch `stills/friend-trades` and send the director their paths with send_message, one line per option.
2. **Server and core (UI-independent; start right after the mockups):**
   - Read docs/areas/accounts.md, shop.md, payments.md, hub.md (friends) and how items are owned and moved today (the ledger, the
     locker's tables, play-coins/rewards). Run `node scripts/impact.mjs` on the files you plan to touch.
   - `TRADES` in packages/core/src/settings.ts: `enabled: false`, plus the hold numbers. With it off, only admins can trade
     (so Eric can try it on hunchess.com).
   - A trade: offer (items both ways, or a gift one way) between two friends; either side changing it clears both Ready; both
     confirm the final list. One server transaction (D1 batch / the ledger's own way) moves every copy, guarded on each copy still
     owned by its giver and on the trade's version, with an op id so a retry never runs twice. No dupes, no lost items. The daily
     balance check (if one covers items) must cover trades.
   - Holds (numbers in TRADES, your call, written in the note): email verified; copies bought with recently bought coins wait N days
     (chargeback laundering); a hold after a new sign-in device or an email change. Never tradeable: admin copies, starter items,
     anything still in a refund window (decide and say).
   - A migration if a table is needed (trades and their history, for a by-hand review of a stolen-account case). Stored data: test the
     migration up on a fresh D1 locally.
   - Rate limits like other write routes. Belgium: crate buying off there (country from Cloudflare, as GUEST.markNotIn does).
   - Unit tests for every guard: two trades racing on one copy, a copy sold or gifted mid-trade, a retry with the same op id, a
     changed offer after Ready, a gift, a hold, not friends, the switch off for a non-admin.
3. **UI, from Eric's pick.** The director sends his pick by send_message. Build it then, at every key size (`node scripts/key-sizes.mjs`),
   light and dark; Handbook and Terms lines (plain, writing.md): off-site deals are between players, we can't see, refund or reverse them,
   trades are final. If no pick has come by the time step 2 is done, report and stop: don't guess the UI.

## Rules
- Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md and .claude/LESSONS.md first. Don't edit a guard test in eric.md.
- Full lane: the director adds the full-e2e label and runs an independent review and one delta re-review. Your job: typecheck, the unit
  tests of the packages you touch, the touched areas' e2e locally, one e2e spec for a trade between two signed-in test accounts.
- Never print secrets or env values; never read auth or config files; never list processes or read /proc; never force-push.
  Commit messages end with only the `Claude-Session:` line. American English. Push at each real step.
- If a decision needs Eric (money, a sign-up, reversing his rule), stop on that part and report it; make every other call yourself and
  write it in the note.
- Report by send_message to the director (session_01JuCWRsjucXVmvWfxQAC7Dn): after step 1 (mockup paths), and at the end (head sha,
  what's built, tests run, open questions, a PR body: what changed, what players see, checks changed old -> new).
