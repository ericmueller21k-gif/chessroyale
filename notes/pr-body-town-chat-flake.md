# Turning chat on in the town shows the lines already said

`e2e/town-chat.spec.ts`'s "chat off" test failed once on #1612's run and passed on its retry. It was the game, on main already, and has
nothing to do with #1612.

**The cause:** turning chat on reopens the town's feed, which asks again from line 0. When a live poll sent before the tap was still out,
its answer ("nothing after line 3") went into the reopened feed and moved its count to 3. The next poll asked only for what came after
line 3, so the lines already said never came. The failed page's snapshot fits: its log had none of the server's "has entered the town."
lines either, which any ask from 0 brings back.

**The fix:** `packages/app/src/live.ts` hands an answer only to riders still on the live line. The new feed already asks for itself as soon
as the old poll is back. The global chat rides the same way, so it's covered too. A sent message's answer had the same race: the town's
feed (`town/chat-net.ts`) now takes it only if it hasn't reopened since. The poll's other readers (friends, trades) load their own lists.

**What players see:** turning chat on in the town always brings the chat of the last 5 minutes. Before, a tap while a poll was out (one
every 5 s) showed only new lines. No new text, nothing moves.

**Changed checks (old → new):**
- `town-chat.spec.ts`, "chat off": turned chat on at any moment → holds one of Bo's polls out across the tap and answers it once chat is
  on. Every check it had stays, with the same times.
- `live.test.ts`: new, an answer to a rider that got off reaches no one, and the rider that took its place asks from its own start.
- `town-chat-net.test.ts`: new, a send's answer from before the feed reopened never moves the new feed's count.

**Proof:**
- On the old build the "chat off" test fails with the same error at the same line as CI's run, and both new unit tests fail. All pass now.
- The whole `town-chat.spec.ts`, three times on each project: phone 48 of 48 passed; desktop 12 passed and 3
  skipped (one test, by its own rule). The "chat off" test is phone-only, as before, so its three passes are on the phone.
- The typecheck, and the live, town chat and global chat unit tests: pass.

Lane: targeted. Also a decision note, a lesson and two lines in `docs/areas/chat.md`. No screen changes, so no key-sizes sheet.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvG9M6u8TCYrPt2Txu
