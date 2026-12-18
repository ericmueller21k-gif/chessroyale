**Friends: your request accepted shows in the invite's toast**

**What changed:** `friends.ts` notices when a request you'd sent becomes a friend, and queues an "accepted" notice behind invites and requests. `Friends.tsx` draws it in the same toast (`AcceptedToast`: Close and Invite). It shows once, a new invite takes its place, and it never shows for someone you've since unfriended. The app spots the change itself, so there's no stored data or protocol change. The cost: an acceptance while your app is closed shows only in the list. Also added: a scene `friend-accepted`, decision docs/decisions/2026-12-18-friend-accepted-toast.md, and updates to hub.md and accounts.md.

**Player-visible:** when a player accepts your friend request while your app is open, a toast at the top right says "<Name> accepted / your friend request", with Close and Invite. Invite is greyed when there's nothing to invite to. It's the same box and place as an invite's, never over a match or the queue, and not on the friends page. Key-size sheets in light and dark: `claude/social-friend-accepted-stills`. The toast is whole at all 8 sizes.

**Lane:** targeted (app logic and a screen; no server, stored data or protocol).

**Tests:** typecheck ✓. vitest friends.test.ts and scenes.test.ts: 14/14. e2e friends.spec.ts on both projects: 11/11. tower-party.spec.ts: 4/4.

**Changed checks (old → new):**
- friends.spec.ts:41 "two players: a request accepted…" gains a step: after Bo accepts, Ann taps Back to her home and sees the toast ("Bo Friend accepted", "your friend request", Invite visible), and Close removes it.
- friends.test.ts gains one case: the accepted notice's order, shown once, replaced by a new invite, none after unfriending.
- Nothing removed, and no guard test touched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
