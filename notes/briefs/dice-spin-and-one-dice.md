# Brief: the Dice Block spins faster, one Dice Block held at a time (Eric, Dec 9 evening)

Eric, verbatim, after testing the preview (claude/fix-tower-menu-dice at 815a6537f, PR #1349, not merged yet):
"dice block seems better. I honestly would like it to spin faster, like way faster, and then it can halt over like the same amount of
time. It can do like a smooth, like 1 second quick slowdown to stop. But if it spins faster, it more is in line with the sound. Also, I
think we need to make a rule: only one dice block. You can only use a dice block when there's no more moves from the previous one left.
Because I did just use like 3 in a row on the same turn, and it definitely bugged the shit out of the game. Which I think rather than
worrying about that, let's just make it so 1 dice block per turn. But also, if like on the next turn, because like I guess. Or you know
what? I think it's even easier this way. Only allow 1 dice block in your inventory at a time. And then we don't even have to add these
other rules because it'll never happen where there's more than 1 dice block. But we still, yeah, I think that works."

Work on branch `claude/fix-tower-menu-dice` (PR #1349's), from its head; new commits on top. Read docs/areas/battle-tower.md first, the
brief before this one (notes/briefs/tower-menu-dice-dec9.md) and the branch's decision notes from Dec 9.

1. **The spin.** The cube's tumble (DiceBlock.tsx: `easeOut((t - B.popMs) / B.tumbleMs)` over TURNS {x:2,y:3}) spins much faster: many
   more turns at a fast, even speed, then a smooth slowdown of about 1 second to rest on its face. The total stays the same (`tumbleMs`;
   DICE_BEATS and the runner's timing unchanged). It still lands exactly flat on its face (the Dec 9 fix: whole quarter turns, the tilt
   eased out). The sound stays the steady C6/G5 alternation at stepMs until it lands; it no longer has to follow each quarter turn, since
   at the new speed that would be far more often than stepMs. Watch it frame by frame (a few stills or a short frame strip, on the
   director-notes branch, never the PR branch). Keep the frame budget (@perf "Dice Block roll" as before).
2. **One Dice Block held at a time.** You can't hold two. The server refuses a buy of a Dice Block while you hold one (with a seal line
   saying so, per docs/rules/writing.md). Its slot on the counter greys with why (nothing hidden: Eric's standing rule). A refresh or a
   buy's new item may still deal it to the counter. Check every way an item reaches you (buy, a floor's reward or start item if any, a
   party's give-back) so none can make it two. Today a floor already carries one of each item, used once a floor (server tower-shop.ts
   carriedItems), so in real play one roll a floor is already the most. Say in the decision note whether that's so.
3. **The test switch (?unlimited=1) matches it:** the refilled Dice Block can be rolled once per turn of yours (the next roll on your next
   turn), so Eric's testing can't stack rolls in one turn. That's what "bugged the game". Find what actually broke when three rolls
   landed in one turn (holds replaced early? the board? the runner?). If a real game can reach it (a party floor, several members), fix
   it. If only the switch can, the once-a-turn refill is the fix; say which in the note.
4. Small: the green "+10" (the ticket/score float) draws over the God King's menu's bottom edge on a phone (notes/assets/tower-menu-dice/
   9-menu-new-layout-match-phone.png). Put it under the menu, or keep it clear of it.

Lane: the full lane's parts that apply. This touches the shop's buy rules on the server (money path): one quick review pass by a fresh
read-only helper is the director's to run, so list in your report exactly what changed on the server. The PR already runs the whole e2e
suite. Locally: typecheck, the unit tests of the packages you touch, the tower spec's tests for the Dice Block and the shop, and the
@perf Dice Block roll. Add one focused check per change to existing specs/tests. Decision notes, short. Area page updated.

Deliver: push to claude/fix-tower-menu-dice at each real step; then send_message the director (@parent): what changed (server lines
named), the head, stills' paths, and the PR body's additions (what changed, player-visible, changed checks old -> new). Don't open a PR.
Commits end only with the Claude-Session line (no Co-Authored-By). American English.
