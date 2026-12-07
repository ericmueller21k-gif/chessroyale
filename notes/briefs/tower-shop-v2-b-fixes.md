# Fix round: PR #1318, tower shop v2 phase B

Model Opus, effort **xhigh** (rules, the runner, tickets and items, fair play). Branch `claude/tower-shop-v2-b`, head 06ea9965 (the
director added two commits: `e2e/areas.json` and a tower-items test fix; start from the branch head). The review:
`notes/review-tower-shop-v2-b.md` on `claude/director-notes`. Read it in full first. Run `node scripts/impact.mjs` on the files you plan
to change, and `--diff` before pushing.

## The director's calls (do all of these, each at its cause, each with a test that fails without its fix)
- **M1:** do the review's fix. A quiet turn change skips only the ultimate's step and the passive, and still runs `rules.everyTurn`, so
  what his move did still shows. Dash's Rush warning reads a `quiet` flag on `TurnContext`. Hush is spent only on what it stopped (a
  passive or an ultimate), and its wait ends when an ultimate is spent for good (`ultCapped` / `ults >= max`), so Stranger after his
  last storm and Hopper after his cast don't hold it forever. Tests as the review says: Slow Start against Wrangler shows `pull` on turn
  2; Hush against Moo or Dash is spent only on a passive or an ultimate, and every board change has its event.
- **m1:** keep the design's "1 a climb": `holdMax: 1` plus a count on the climb (`met.queens`, written with its use). A held queen doesn't
  go into a floor of a climb that has had one. Say so on the card or the menu row (greyed with why), per docs/rules/eric.md.
- **m2:** a party member's free leave gives back their used items of that fight, in the leave's batch. A board-wide start item (Slow
  Start, Sleepy Bosses) carried by two members uses only the first holder's copy.
- **m3:** `staggered` only for a real Strike (`staggerNext`), so the God King never claims a Strike Sleepy Bosses made.
- **m4:** charge the time already spent on the move to the bank before the turn is dealt again, solo and in the room, for every menu item
  and the Dice Block's roll alike. A used item never gives time back. Extra Time then is 30 s, as its card says.
- **m5:** Lullaby calls off Dash's warned Rush too: a `calm` hook on BossRules for bosses that keep their own warning (Dash's
  `rushWarn`). Check the other bosses for their own warning state while you're there.
- **m6:** the download lists each climb's `extra`.
- **m7:** no code. Record in the decision note that guests roll only with a counted host end.
- **Nits:** pass `full` to `useRefusal` for Freeze and Roadblock (an item never spent on nothing; the menu row greys with why); a real
  assertion at `tower-uses.test.ts:136`; the Handbook line as the review suggests; Extra Time's card "You get 30 more seconds on your
  clock."; the replace-climb confirm names a lost Extra Life if the climb has one. Leave the `writeTowerEnds` nit (it needs a D1 failure).

## Rules
Docs: update the decision note (`docs/decisions/2026-12-07-tower-shop-v2-items.md`, 250 words or fewer) and the area page if behavior
changes. Text per docs/rules/writing.md. A screen change gets the key-size sheet for what changed (stills to `notes/assets/tower-shop-v2/`
on director-notes, never under docs/). No guard test of Eric's rules may change. Commits end only with `Claude-Session: <your session URL>`.
Push at each real step. When done, write a short PR-body addendum to `notes/fixes-1318.md` ON THE PR BRANCH (`claude/tower-shop-v2-b`),
listing each finding and its fix, new tests, and changed checks old → new. Then stop.
