# Independent review: who leads a party, and a party's seats in a Squads lobby

Read `notes/briefs/rules-common.md` first. Read only: push nothing to the code. Two branches, reviewed together because both change a party's stored state (`packages/server/src/squads-party.ts`):
- `claude/party-tower` at `caae92c11`: only its party-state part, commits `d4399685b`, `6e1adb41d` and `caae92c11` (the leader keeps the lead through a game, 60 s after it, 20 s after a drop; coming back into the tower rejoins your party). `docs/decisions/2026-12-30-party-lead.md`.
- `claude/party-squads` at `70af693b6`: only `412cbad6e` (a member with no seat in the lobby stays in the party) and `123e024fb` (a reload keeps "Back to your party").

Merge both in a throwaway checkout and review the result. The helpers are still playing these modes and may push more; look only at the commits above. Findings and calls from playing: `notes/party-test-tower.md`, `notes/party-test-squads.md` if there yet.

About 45 minutes. Prove a suspected fault by making it happen, in a unit test or a local party; don't report a guess as a fault.

1. **A party stuck without a leader who can act.** The hold is endless while a game is on. Tower, Squads, 50 v 50, the Hidden Boss's room, each: the leader closes the game for good early in it; is knocked out or leaves and goes to another mode; the game's room is evicted, errors or no longer exists; the answer is lost. How long can the friends who came back be stuck, and what does their screen say? Can they still leave, and join or start another party?
2. **The lead going to the wrong person.** The leader reads the end page for 59 s and 61 s; two tabs or devices of one account; a leader who comes back during the check; a kick, a promotion, a leave during a game; a member who joins while the leader is held; a party of one person and bots.
3. **Alarms and cost.** Does `nextAlarm` ever loop at once (a due time in the past that isn't cleared), or never fire? What does the 10 s check cost for a 50 v 50 party with one friend back for 25 minutes? Does asking a lobby for its status wake or keep alive an object that should sleep or be gone?
4. **Stored records.** A party stored before this change, in every state (waiting, queueing, placed, starting), read by the new code; the new optional fields read by the old code during a deploy.
5. **The tower's climb.** The floor after a win is the leader's climb: can a friend's own solo climb be changed, lost or advanced by mistake? Rejoining after a reload: into a party you were kicked from or that has closed; with two tabs; when you meant to climb alone.
6. **Squads' `placed`.** A friend who joins mid-game, one who left the lobby, the squad's next game: does each see the right screen, and can a seat be taken twice or by someone who isn't in the party?
7. **The tests.** Do the new ones fail on the old code for the reason they name? One changed check in `squads-queue.test.ts`: does it still check what it did?

Any fair-play or account weakness: by message to the director only, never on GitHub or in a file.

Report by `send_message` to session_01JuCWRvS8s1R844zXALBNfq: blockers first, each with how you made it happen and whose branch, then small things, then what you checked and found fine, and what you didn't check. Don't wait on CI.
