# Brief: town chat, turned on, showed none of the lines already said (main's run on 536bdc13, Dec 28)

Opus at high, fresh. New branch `claude/town-chat-on-lines` from main. Read `notes/briefs/rules-common.md`, `.claude/LESSONS.md`, docs/areas/chat.md (or where the town chat is), then this. About an hour.

**What happened:** shard 11, phone, `e2e/town-chat.spec.ts:868` ("chat off …"), first try, line 904: 12 s after Bo turned chat on, no line of Ann's. The retry passed. The page at the failure (error-context) had an enabled typing line and in the log **only Hollow's line**: not even the two gray "Player has entered the town." lines, which Bo has read since before. So no answer with lines was taken after the feed opened again at `town=0`, or it was taken and dropped. The only trace is the retry's (passing).

**What I ruled out by reading** (`town/chat-net.ts`, `live.ts`, `TownChat.tsx`): the old question's answer moving the new count (Dec 22's fix, `riders.has(r)`) and the held answer coming before the effect. **Not ruled out:** two reopenings close together (`onAccountChange` and `onChatOn` both `setHear`, the account's answer to PATCH /api/me or an older GET /api/me landing late); a poll cut off at `liveTimeoutMs` (10 s) while the test holds it; the room gone on the server (the live hub restarted: numbers start over, lines lost) or this instance's old copy (`townSlice`, `FORCE_MS`).

**Do:** reproduce it first, inside the page (a recorder of every /api/live question and answer, every open, take and drop, with times), repeated under load (CPU 4x to 6x, several workers) with the PATCH, the held poll and the account's answers put in each order on purpose. Say the cause only when you've made it happen. If players can hit it (chat turned on and the lines never come), fix the app or the server at that place, with a unit or e2e test that fails before. If only the test can, fix the test's own ordering. `e2e/town-chat.spec.ts` is one of Eric's guard files: adding is fine; change or loosen no existing check, tell me instead. No longer timeouts, no skipping.
If an hour of tries doesn't reproduce it, stop: add the recorder's output to the test's failure message, so the next one tells us, and report that.

PR text `notes/pr-body-town-chat-on-lines.md`, a decision note of about five lines. No PR. Report the sha to the director (session_01JuCWRvS8s1R844zXALBNfq).
