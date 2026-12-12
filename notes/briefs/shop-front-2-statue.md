# Fix: PR #1381 (the bigger shop front) breaks a tap on the bronze statue. Opus, high (the town's picking). Targeted lane.

Read notes/briefs/rules-common.md first, then docs/areas/town-square.md. Branch `claude/shop-front-2` (PR #1381, head 97fb4c05):
pull it, commit on top, push. Never force-push or rebase.

What fails (CI run 49021377886, shard 3, phone and desktop, both tries): `e2e/town.spec.ts:539` "the bronze statue: a tap on it walks
you up to it ...": `townTap(page, "statue", "bronze")` is false ("the statue is drawn"). On main the same spec passes.
What the director found: gliding to the bronze statue's square (STATUES "bronze" c, r) and reading `__townAt("statue", "bronze")`
gives a point on main ({x:195, y:381} on a phone) and null on this branch, though the two screenshots look the same (the statue fully
in view, nothing in front). So the picture is fine and the pick is wrong: `engine3d.ts` `tapPoint("statue")` uses
`closeUp.statueBox[i]` and `pick(px, py)`; something in the PR (the shop's wider box from `shop-front.ts`, its step forward
`TOWN_FEEL.shopStep` in `street.ts withRows`, the lot it now takes) makes `pick` answer something else there, or the statue's box
go off. Find which and fix the cause in the app: a player's tap on the bronze statue must open it as on main. The shop's own taps must
still work. Do not touch the statue test.

Prove it: `e2e/town.spec.ts -g statue` and `e2e/town-street.spec.ts -g "Colosseum Row"` on phone and desktop, the town unit tests you
touch, typecheck. Add a line to the PR body file `notes/pr-body-shop-front-2.md` on claude/director-notes (what broke, the fix), then
report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message, short. Commit messages end only with your Claude-Session
line. American English. Aim for under an hour.
