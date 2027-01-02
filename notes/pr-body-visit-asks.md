Tapping Visit on the friends page while the list was loading used the last known square without asking: a friend who had left Chess Town since, and you were sent there anyway. Most likely what main's run on 6c3be1187 caught as a second try (`friends.spec.ts`, "Visit").

**What changed:** the tap always asks where they are (`refreshOnline(true)`, friends.ts). The list's own light refresh is still skipped while the whole list loads.

**Players see:** "… isn't in Chess Town anymore." every time it's true, and otherwise the friend's square as of the tap.

**Changed checks:** none. New in `packages/app/test/friends.test.ts`: Visit with a list load on its way, the friend gone home (says so, you stay) and moved (their new square). Fails without the fix.

Lane: targeted. Note: `docs/decisions/2027-01-02-visit-asks-now.md`; `docs/areas/hub.md`, one line.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
