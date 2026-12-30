# Tests that need a second try, fixed at their causes

Branch `claude/test-retries`, off main. Read `notes/briefs/rules-common.md` first. Two commits' worth of work, kept apart:

## A. May go in now (no guard file touched)
1. **A notice you closed comes back if the page reloads or closes right away.** `pointsBackSeen` and `chatNoticeSeen` (`packages/app/src/account.ts`) take the
   notice off the screen and then send a plain `fetch`; a reload within a few ms drops it, so the server never hears it (`fairplay.spec.ts:432`, line 498,
   desktop, Dec 30: the dialog was back after OK and a reload). `keepalive: true` on both is probably the whole fix: prove it with a held or slow server
   answer, and look for other "seen" or "dismissed" posts of the same shape (grep the app's `fetch(` with POST that nothing waits for).
   A reload that reads the profile before the POST lands can still show it once: say whether that can happen and if a line in the profile's read order settles it.
2. **`global-chat.spec.ts:72`, line 101: `page.reload: net::ERR_ABORTED; maybe frame was detached?`** (GitHub only, several times; service workers are blocked in that
   test, so it isn't the new-version swap; the whole attempt lasts about 3 s). Find what else navigates or reloads at that moment (the app's own reload, a
   location change, the site gate, the version check). If it's the app reloading by itself while the player does, say what a player would see.

## B. Prepared only, on `claude/test-retries-guards` (guard files: Eric's OK needed first, so no PR)
3. **`boss-powers.spec.ts:175`, line 286: "engineMove: no move kept"**: after the thaw the test wants a move after which the freeze can come; in some positions
   (Qh4 and Bc5 on f2: `rnb1k1nr/pppp1ppp/8/2b5/4Pp1q/8/PPPPN1PP/R1BQKBNR w KQkq - 2 5`) none exists. Make the test steer earlier or accept what the rules give,
   checking the same things as now.
4. **`languages-guard.ts:218`, Chess Town: "the same elements as English"**: a boss or kid spoke in the town chat (`startChatter`, `CHAT.everyMs`) while one language's
   page was slower to be measured. Hold the chatter still for the measurement (its own lines aren't translated).
5. **`languages-shop.spec.ts` "Crates, with the ones you don't have"** can measure before the boss tokens' pictures are in (`TokenArt.tsx`, `data-drawn`): count
   `.token-art:not([data-drawn])` as still loading in the quiet poll.

For each: show the failure forced first, then the same passing. The rule each guard checks stays the same, word for word. Don't raise a time limit
without showing what takes the time. No new test files. Report both shas, and for each item one plain sentence on the cause.
