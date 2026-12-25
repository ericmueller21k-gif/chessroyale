# A party's floor that comes as you leave the tower (Dec 25)

**What happened.** "Start together", then Back before the server had answered. Its answer (the party's floor) came while the lobby was fading out,
so the town kept it for a walk that never came. Your own next Start then took you to that old floor, with the party, not to your own climb.
A CI run caught it: `tower-party.spec.ts` "you go out during the walk" ended in a battle with the party's two bots.

**Now.** On your way out counts as out: the floor goes straight into its battle, as it already did for someone on the street. Nothing is kept.

**Why not drop it.** A party's leader can press "Start together" while you're on your way out, and your team would wait for you.

**Tests.** `tower-party.spec.ts` "Start together, then Back before the server has answered" holds the server's answer until Back is tapped. The
"you go out during the walk" test now waits for the walk to begin before it taps Back.
