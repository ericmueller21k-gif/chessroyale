# Chat says nothing of its switch until the account is known

A follow-up to #1789, found by the layout watch. The opening screen waits 4 s for your account, then shows home as if offline while the load goes on. From then until the account arrived, a signed-in player with chat on read "Chat is off. Turn on chat".

**What players see now:** the chat panel stays empty and greyed, at its size, until the load answers. "Chat is off" shows only when the account or a guest's device really has it off, or once the load has failed. Settings' chat switch is greyed for as long. No new text.

**How:** `chatOn()` asks the new `accountUnknown()` in `account.ts`: the account is on its way, or the opening screen gave up on a load that is still out (or on the Try again after it). `accountLoading()` and what else reads it are unchanged. The shop and the board pick don't have this fault: from 4 s on, the shop shows its offline notice, with no board to pick.

**Checks, old to new** (none removed)
- `global-chat.spec.ts`, "your account still on its way": looked once, at the start. It now looks again 5 s later, past the 4 s.
- `account-load.test.ts`, new: not known past the 4 s nor during a Try again, then on as the account has it; and off once the load fails.
- Both fail with the old code.

**Lane:** light, as asked. The impact map says full because `account.ts` is a sign-in file: the change there is one flag, read only by chat.

**In flight:** `claude/signup-password` changes `account.ts`, `chat-on.ts`, `global-chat.spec.ts`, `account-load.test.ts` and `chat.md` too; `claude/layout-fixes-18` changes `account.ts`.

**Tested here:** typecheck of the app, server and e2e, the app's 4,895 unit tests, and `global-chat.spec.ts` on desktop. No still or test of Settings' switch while the load is late. Stills of home and Auto Chess 6 s into a held load, four sizes from 900 px wide, light and dark: branch `stills/chat-while-loading`, eecaacfd3.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs2MYiGmN7JRJQ5hXn
