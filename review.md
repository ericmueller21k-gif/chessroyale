# Second delta review: PR #1220, chat report (`claude/chat-report` at `4e2d3b59`)

**Verdict: SHIP.** No Must. The four fixes do what they claim, and P1 to P3 from the first delta review now pass. One Should: the
claim lets every request in the same millisecond through. The fix is one line and is worth putting in this PR. The director decides.

**What I did.** I read the fix commit `4e2d3b5` (diff against `6723d53`, the merge of main; the rest of `7e58af58..4e2d3b59` is
#1218, keys for coins, and isn't reviewed here). I re-ran P1 to P3 (`probes/chat-report-delta.probe.test.ts`; P1 now passes
`now` to `chatReportsWaiting`) and wrote P4 to P8 (`probes/chat-report-delta2.probe.test.ts`). Copy either into
`packages/server/test/` and run it with vitest. `chat-report.test.ts` passes (18 tests). I didn't run the typecheck, e2e or a live
server.

| Probe | What it checks | At 4e2d3b59 |
|---|---|---|
| P1 | A Remove stays answered after the 180-day prune | passes |
| P2 | 200 sequential repeats: at most `perDay` reads | passes (1 read) |
| P3 | A 300-line flood doesn't empty a line typed 2 minutes earlier | passes |
| P4 | 20 repeats with the same `now`, at once: one read | **fails: 20 reads** (Should 1) |
| P4b | 20 repeats a millisecond apart, at once: one read | passes |
| P5 | The winner's read fails: the first lines are kept, `readAt` is set | passes |
| P6 | An empty re-read keeps the first lines | passes |
| P7 | A winner whose read takes longer than `rereadMs` doesn't overwrite the next winner's lines | **fails** (Nit 1) |
| P8 | An unanswered report counts at 179 days and stops counting after 180 | passes |

## The fixes

- **M1, the repeat's reread limit: holds, apart from ties.** A repeat inside `rereadMs` costs one D1 read and no room call. Past it,
  the claim `UPDATE … WHERE id = ? AND lines = <the JSON read>` and the read-back let one request through when requests reach D1
  at different times (P2, P4b). What you asked to check:
  - *Can the claim lose a report's lines?* No. The claim writes `{...kept, readAt}`, so the kept lines stay in the row. A winner
    whose read fails writes `mergeHeld(kept, {lines: [], unread: [all]})`, which keeps them too (`read()` catches errors, P5). A
    loser writes nothing. If the Worker dies between the claim and the write, the row keeps the old lines with the new `readAt`, and
    the next minute's repeat reads again.
  - *Can an emptier re-read overwrite the first lines?* No. `mergeHeld` takes the union of the stored and new lines (P6). The first
    lines leave only when newer lines push them past `typedKeep` (30), as designed in N3.
- **S1, the waiting count: holds.** `r.at > now - keepDecisionsDays` bounds it to the window that the decisions and the words share.
  A report inside the window with no decision after it is counted, including at 179 days (P8). A decision is always made after the
  report it answers and is kept 180 days from then, so it outlives the report's window and never drops out first (P1). The
  `reports_reason (reason, at)` index covers the new bound. `checkAlerts` and `digest` both pass `now`.
- **S2, the global chat's hold of 9,000 lines: holds.** `capCount × typedWindowMs / capWindowMs` is 5 × 1,800 = 9,000, the most the
  chat's server-wide cap lets through in 30 minutes, so a flood can't push out a line typed earlier (P3).
  - *Memory:* a held line is at most 80 characters and 240 code points (`typedText`), so at most about 1 KB of UTF-16 plus about
    100 bytes for the object and its `by`. 9,000 lines come to about 10 to 12 MB at most, as the note says. I checked whether a
    held string could keep a larger parent string alive (V8's sliced strings). It can't: the Worker cuts `text` to `TOWN_INPUT_MAX`
    (1,024) and the body to `TOWN_BODY_MAX` before the RPC, the hub gets a fresh copy, and `tidyMessage`'s replaces copy any
    string they shorten. At most a single trimmed space can be retained.
  - *Alongside the rest of the hub:* the `LiveHub` Durable Object (`live-hub.ts:37`) shares the isolate's 128 MB with the town
    room, the live counts and, under `TEST_SWITCHES` only, a `GlobalChat` per test room (each with its own 9,000 cap, but e2e rooms
    never fill). 12 MB in the worst case is fine. Each typed line now copies and scans an array of up to 9,000 entries
    (`holdTyped`), at most 5 times a second, which is microseconds.
  - Match rooms stay at 300. The decision note says why, and that Nit 5 (a separate storage key) is a follow-up. That's a fair
    call.
- **The prune's lower bound: holds.** `at >= before - 30 days` uses the same index. Nothing older is left uncleared: town-line
  reports date from Oct 28, so none is older than 210 days, and chat reports are new. The one gap is a prune outage of more than
  30 days, which would leave those words for good. The decision note says so.
- **Docs and comments** (`chat.md`, `fairplay.md`, the column notes in `accounts.ts`, `roomHold`'s note): they match the code.
  Nit 1 of the first delta review is done.

## Should

1. **The claim lets every request with the same `now` through** (`fairplay.ts:767-769`). Probe P4: 20 repeats at once that share
   one `now` all read the rooms. They all `SELECT` the same `dup.lines` and build the same claim string. The first `UPDATE` writes
   it, the rest match nothing, and then every read-back sees "its" claim. `now` is `Date.now()` at the start of the request
   (`api.ts:351`). It has millisecond resolution, and in a Worker it moves only between I/O events, so a scripted burst from one
   account lands many requests on the same value. The cost is one burst a minute for each report the account has, against the
   first review's sustained flood, so this is a Should and not a Must. The note's "a burst of repeats also makes one read" doesn't
   hold as written, though.
   Fix (tested locally; P4 then passes and `chat-report.test.ts` stays green): make the claim its own test, with no read-back:
   ```ts
   if (await sql.first<{ id: number }>("UPDATE reports SET lines = ? WHERE id = ? AND lines = ? RETURNING id", claim, dup.id, dup.lines))
     await sql.run("UPDATE reports SET lines = ? WHERE id = ? AND lines = ?", storedHeld({ ...mergeHeld(kept, await read()), readAt: now }), dup.id, claim);
   ```
   D1 and `memoryDb` (node:sqlite) both support `RETURNING`. Only the statement that changed the row gets a row back, and it saves
   one D1 read.

## Nit

1. **A winner whose room read takes longer than `rereadMs` overwrites the next winner's lines** (`fairplay.ts:769`, probe P7). The
   final write is unconditional. If A claims at t+60 s and its Durable Object calls hang for more than a minute, B claims at
   t+120 s, reads and writes, and then A's write lands and replaces B's merge, losing B's newer lines. It needs a room read of
   over a minute, so it's rare. The `AND lines = <claim>` in the fix above closes it: A's late write then does nothing. Lines A
   alone read are also in B's read, since the rooms hold 30 minutes.
2. **"Couldn't read" sticks once set** (`chat-report.ts:117`, from N3, not this delta). `mergeHeld` unions `unread`. A single
   repeat whose read fails (now at most once a minute) marks every room unread on a report whose first read succeeded, and later
   good reads never clear it. The moderator then sees the global chat's lines under "the global chat couldn't be read". Keep a
   room in `unread` only when no read has succeeded: `now.unread?.includes(w) && (kept?.unread?.includes(w) ?? true)` for repeats,
   or drop the union. It's optional.
