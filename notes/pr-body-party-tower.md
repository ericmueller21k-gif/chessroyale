The Battle Tower played hard with parties of two to four (Eric, Dec 30), and what that found, fixed. One rule here is for every kind of party.

**What changes for players**
- **The leader keeps the lead through a game** and for 60 s after it, or 20 s after a drop, in the Battle Tower, Squads, 50 v 50 and Boss Battle's party. Whoever was back first used to lead, and a tower party went on with that person's climb.
- Kicked, too late for the last seat, turned away after a kick, or the party closed: you're told, in the town too. You were told nothing.
- Your floor's room closed before you got in: you go down to the lobby and are told. You were left standing in the floor room.
- After a reload, going into the tower brings you back into your party. The clerk showed four open seats.
- While the leader is away their friends see "Waiting for …", with READY greyed. It said "A new climb from floor 1".
- With two tabs open, the one you pressed READY or START in goes to the floor. Both went into one seat.
- In the floor room your three teammates show whole at every size. They were cut off.
- A champion's words keep off teammates, their checks and Kick, with a 3 px gap wherever there's room.
- A floor left free brings you to the lobby. The clerk said the climb was over. A floor won while you were away counts as cleared in his words.

No new text to translate.

**Changed checks (old → new)**. None guards a rule in `docs/rules/eric.md`.
- `crowd-party.test.ts`, 3 places: `CROWD_PARTY.leadHoldMs` → `PARTY_LEAD.leadHoldMs` (the same 20 s).
- `squads-queue.test.ts`, "up to four join": a leader who drops loses the lead at once → after 20 s.
- `tower-party.spec.ts`, "you go out during the walk": your own Start right after → Leave party first, as you're back in your party now.

**New checks**, for each fix above: the server's party and lobby tests, `tower.test.ts`, `tower-floor.test.ts`, `speech-place.test.ts`, and in `tower-party.spec.ts` kicked and invited back, a room that closed, away too long, and the ninja's words on a tablet.

**Stored state:** the party's record gains optional fields (`overAt`, `gameCheckAt`, `filling`, `gameMisses`, `starting.at`). No D1 change. A party saved before the deploy: in the tower and Boss Battle a leader away over 20 s loses the lead, as before; Squads and 50 v 50 ask their last game first; a START left over with no time on it is dropped.

**Not touched:** pay, odds, sign-in, fair play. The protocol's messages are the same.

**Tests:** typecheck, `packages/server` (4084 pass) and the touched app tests pass; the tower's party e2e pass on the merged build. Full account: `notes/party-test-tower.md` on `claude/director-notes`. Decision: `docs/decisions/2026-12-30-party-lead.md`.

**Lane:** full (stored party state and code every party shares): please add `full-e2e`. Reviewed at 4d42270ab; `1fb65805b` answers that review. `2c9408a04` fixes the first full run's one fault (`hidden-boss-room.spec.ts:138`, computer: his words touched a check as they popped in) and merges main. Stills: `stills/party-tower`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRs5cFXnn6otrperTNX
