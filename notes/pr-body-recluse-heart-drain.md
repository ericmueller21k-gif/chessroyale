# Hidden Boss phase 2: your heart at stake drains live, empty as he cuts it

Branch `claude/recluse-heart-drain`. From Eric's request on Dec 13: "each one should like tick, like drain basically from top to bottom.
And then when it reaches 0, then it like, it disappears while it's still your turn."

**Why the heart seemed to go only after a move (no bug in the rules, server or sync).** The cut already landed live: solo checks
every 200 ms (`Phase2Game`), the server's alarm is set for the moment the move turns slow (`arm` → `phase2NextDue`), and both are
covered by existing tests. But players are told 5 s while the move is judged at 6.5 s (the hidden 1.5 s allowance), the cut heart
stays drawn whole through the slash's 0.5 s wind-up, and nothing showed the time running. So a move made around 5 to 7 s looked as
if it took the heart with it. The drain fixes this by showing the real time left.

**What changed**
- `heartDrain` (`packages/app/src/recluse-phase2.ts`, pure): 0 to 1 over the whole judged time (`slowJudgeMs`) from the board's
  `turnAt`. That's the synced clock online, and while paused it holds where the clocks stopped (`v.paused`). It's null on his move,
  on a bot's board, with no clock running, with no hearts left, or after this move's heart is already cut (`slashAt >= turnAt`: the
  rest of the move is free). No protocol change.
- `RecluseHearts.tsx`: the top heart left on your board (big or small) drains from the top. A nested svg's viewport clips the full
  heart below the line over the empty slot's art, with no ids and no new CSS. The drained part takes the empty slot's look, so at
  empty it already matches the slot the cut leaves. His slash then cuts that empty shell (bots' cuts still split a full heart). Your
  move made, the heart is full again.
- No new setting: it uses `slowMoveSeconds` and `slowAllowMs`. Area page `docs/areas/bosses.md`, decision note
  `docs/decisions/2026-12-13-recluse-heart-drain.md`, and the internal handbook (one sentence, regenerated).

**Call (in the decision note).** It drains over 6.5 s, not 5 s, so empty = the cut. If it drained over 5 s, the heart would sit empty
for 1.5 s and still be yours: the same mismatch Eric hit. The rules text still says 5 s, and the allowance stays unsaid.

**What players see.** In phase 2, on your move, your top heart's red drops from the top over about 6.5 s. At empty, his slash cuts it
during your turn, and the next heart stays full for the rest of that move. Your move made, the heart is full again; on your next
move the next heart drains. The column keeps its size and place. Phone and computer, solo and online; bots' hearts never drain.

**Changed checks (old → new)**: nothing removed or loosened.
- `e2e/recluse.spec.ts:1082` "phase 2's hearts": *added*: mid-move your top heart is part-drained (`data-drain` between 0.2 and 0.95)
  while all 8 are still yours; exactly one heart drains on the page (yours, the top one); once cut, the slash's halves are the empty
  shell's and nothing drains. Its existing "heart cut with no move made, at turnAt + 6.5 s" check stays as it was.
- `packages/app/test/recluse-phase2.test.ts`: *new*: `heartDrain`: 0 at the turn's start, 0.5 halfway, under 1 at 5 s, 1 exactly at
  the judged time; null after this move's cut, on his move, on a bot's board, with no clock, decided, or out of hearts.

**Looked at**
- Frame strip, light and dark (drain at 0.1, 0.35, 0.65, 0.92; the cut at +100, +560, +700, +1000, +1500 ms; after a move by real
  taps; the next heart draining; refilled after a move): `notes/assets/recluse-heart-drain/drain-strip.png` on `claude/director-notes`.
- Key sizes (dark, mid-drain at about 0.5, all eight sizes; the column keeps its size and place; bots' columns full):
  `notes/assets/recluse-heart-drain/key-sizes-dark.png`.
- `@perf` "the Hidden Boss's phase 2 on a slow phone" (4× CPU slowdown), on this branch: four boards in play p95 16.8 ms, 2% dropped
  (11 of 504), longest 100 ms; the slash and fade p95 16.8 ms, 1% dropped. Passed.

**Local runs.** Typecheck clean. Unit: `recluse-phase2.test.ts` and the handbook tests, 270 passed. e2e: `recluse.spec.ts:1082` on
phone, passed (twice). Lane: targeted (boss content; the impact map says boss lane). CI e2e: the recluse, handbook and landing specs
plus the smoke set.

**Overlap.** `claude/stranger-cyclone` also changes `docs/areas/bosses.md`, `docs/internal/handbook.md` and `faq-content.ts`, and
`claude/boss-line-variety` also changes `bosses.md`. They touch different sections; if `handbook.md` conflicts, regenerate it with
`npm run handbook:internal`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtvjWhSrVzXVipuoRa
