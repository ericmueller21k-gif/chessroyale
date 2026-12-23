# Review: the champion's save in the Battle Tower (claude/tower-save, #1691)

Reviewed at `74629d71`, Dec 23. The branch has since moved to `2c278797`, a merge of main: the PR's own diff is the same line for line.

## Verdict: MERGE, once the e2e run is green

I found no bug in the code. Nothing needs changing before the merge. Three guards have no test (point 7). The first one protects Eric's
Oct 24 rule on floors of several bosses, so I'd add it in a small follow-up; the test is at the end of this page, already tried.

**What I ran:** the save, several-bosses and lobby tests (81 pass); 4 tests of my own (all pass); 18 guards broken one at a time; a simulation for
part 2. **What I didn't run:** the typecheck and any e2e. On `2c278797`, `check` (typecheck and unit tests) has passed; the e2e run was still going
when I wrote this, and only it covers the changed spec. I looked at 2 of the 10 stills (solo and party, phone): nothing clipped or overlapping.

## Part 1

1. **Once a floor: right.** The save is kept in the match state the bosses share, so it is one per floor however many bosses there are. My test: he saves,
   the match is written out and restored, the player re-picks, then blunders again. There is no second save, with one, two or three bosses. By reading:
   solo's kept game and the server's lobby store the same state, so a reload, a reconnect and a restarted object keep it. A rematch or the next
   floor builds a new match, so it starts fresh. A reload during the scene goes straight to the re-pick without the rest of the scene.
2. **Charges, items, counts: right.** After a save and a re-pick, the match state is identical to a match where the blunder never happened (charges,
   move count, the bosses' powers and meters). I compared everything except the save's own record, the player rows and the round. Extra Strike, Crystal
   Ball and Extra Time used on the saved turn stay used, can't be used again, and Extra Strike still counts for the re-pick. He keeps 3 charges. By reading:
   the saved turn earns no best-move ticket and the re-pick can earn one, and lives follow the move count, which goes back by one.
3. **Floors of 1, 2 and 3: right.** The reply shown is the one from the boss whose turn is next. The same boss is next after the save, and no meter moves.
4. **Mixed versions: safe, one cosmetic problem.** In a party, a tab still on the old app ignores `lastStand.back`: it shows him fallen, says the
   fall "leaves you ×3", and has no menu for him until it reloads. The server's state is right throughout. A new app on an old server gets no save. I'd leave it.
5. **The clock: right, by reading.** The next clock starts after the scene, in solo and on the server. The server's own timer decides, so an app in the
   background costs nobody time. The saved move also earns its usual increment, as in Boss Battle.
6. **Other modes: unchanged.** Everything new depends on `towerFloor`. Turning `back` on in Boss Battle fails a test, and so does removing the Hidden Boss's
   block (he is never drawn in the tower).
7. **Guards broken one at a time.** 14 were caught: once a game, on in the tower, the Hidden Boss, no extra gift, charges kept, `back` set, `back` only
   in the tower, the items check, its squares, his held pieces, the fallen state, the move count, the barred move, and the server's longer reveal.

   **No test catches these:**
   - **A floor of several where only a boss who isn't next to move has changed the board** (`packages/chess/src/runner.ts:1602`). Read only the next boss instead
     of all of them and every test still passes. Players couldn't reach this line before this PR.
   - **A piece of his that an item stops you from taking this turn** (`packages/chess/src/tower-dice.ts`, `itemsAlter`, the `binds === "crowd"` line).
   - **`itemsAlter` looking at his reply's turn** (`crowdMoves + 1`): reading this turn instead passes. The Dice Block's hold has no test with the save either.
   - A second save on the re-pick itself: two fields block it (`lastStand` and `barred`), and no test removes both. No action needed.

   I didn't break the screen pieces (`BossDock`, `Crowd`, `kingRiseAct`): only the e2e covers those.

## Part 2: could every boss use Big Boy's narrower test?

**Not every boss. It looks safe for nine of the tower's fifteen (Big Boy has it already). The other six should keep today's rule, and so should Birdie in Boss Battle.**

How I measured: Stockfish played one-boss floors (floor 20's settings, 4 to 7 battles a boss) to move 26. From move 6 on I counted the turns when he
is ready today. On up to three blunders a turn, I then checked whether the reply the judge fears is a move that boss may really play. "Narrower" is today's share
plus the other turns, times how often that reply was allowed. These are small samples from low-strength searches: read them as rough, to about 10 points.

| Boss | Ready today | With the narrower test | What could go wrong | I'd |
|---|---|---|---|---|
| Big Boy | about 100% (his own test) | the same | Nothing new: 0 of 75 sampled replies were blocked. | keep |
| Boingo | 31% | about 100% | His funhouse can change the board before he replies. | change |
| Sawyer | 22% | 97% | His walls block some replies (4% of those sampled). The test catches that. | change |
| Ginger | 51% | 95% | Frozen pieces can't be taken, so the feared capture may not be allowed (11%). The test must include that rule. | change |
| Folio | 61% | 99% | The same as Ginger (3%). | change |
| Moo & Moon | 80% | about 100% | The same as Ginger; none seen. | change |
| Babur | 82% | 98% | The hoop, Eric's Oct 24 case. The reply was not allowed in 1 of 8. The test catches it. | change |
| Puddles | 85% | 99% | A watering can come before his reply (9 of 199). Sit out then. | change |
| Wrangler | 93% | about 100% | Nothing seen. | change |
| The Stranger | 90% | not measured | In the Cyclone, naming a reply could show which piece is real. The burn changes the judge's numbers. | keep today's |
| Alfil | 79% | not measured | With pawns marked, his next turn is the fusion, so the reply shown may never come. | keep today's |
| Chub & Chirp | 52% | about 100% by the reply alone | In the race the judge's number includes the carrots, so the reply shown may not be why the move is bad. | keep today's |
| Smudgy | 46% | about 100% by the reply alone | The reply or the number can give away his hidden rook. | keep today's |
| Grex | 11% | about 100% by the reply alone | The judge's number includes the fire, so the reply shown may not be why the move is bad. | keep today's |
| Hollow | 0% | about 100% by the reply alone | **Shows hidden pieces.** 48 of 193 sampled blunders or replies touched a dark square, and the number alone can hint at one. | keep today's |

Boss Battle only, from reading the code: Don Dough and Chandy could change (their powers only hold or block pieces). Birdie should keep today's rule (the train changes the judge's numbers).
Timber should too until someone checks his powered turns. Dash never makes him sit out. The Hidden Boss blocks him whatever the test.

**The judge's number.** Where a power only holds or blocks pieces and the feared reply is allowed, that threat is real, so the warning is honest. His later moves may
still be limited, so the exact size of the loss can be off. On 1,085 sampled blunders on turns when today's rule lets him act, the reply was allowed every time.

**Floors of several bosses.** I measured him ready on 49% of turns with two bosses (385 turns) and 33% with three (384), against the author's 29% and 22%. My battles
drew other bosses, and mine counts Big Boy by the general rule. The gap shows how much the draw matters. Multiplying the one-boss shares
gives a rough before and after for my proposal: **one boss 59% to 77%, two 35% to 59%, three 20% to 45%.**

**What I'd do:** make the change for those bosses, in its own PR after this one. Use one shared check in place of the general rule: play the crowd's move on a copy, with whatever that move sets off (Sawyer's swap, a toppled toy tower), and he acts only when the
judge's reply is known, the side may play it (`sideBossAllowed`, with the pieces just held counted as `heldSafe`), and nothing of the bosses' happens first. A boss who should
keep today's rule says so in his own rules. On a floor of several, every boss must pass.

**How big:** small to medium. About 100 lines in `boss-powers.ts`, `runner.ts` and a line in the bosses that keep today's rule, plus a test per boss, `docs/areas/god-king.md` and a decision
note. No change to stored data, the protocol or the screens. It changes Boss Battle as well, and it replaces Eric's Oct 24 rule for those bosses, so **Eric decides**.

## The missing test for `runner.ts:1602`

It passes on the branch, and all three cases fail when the line reads only the next boss. It goes in `packages/chess/test/`.

```ts
import { expect, it } from "vitest";
import { MatchRunner, boardAltered, legalMoves } from "../src/index.ts";
import { DEFAULT_SETTINGS, RAID_SETTINGS, mulberry32 } from "@chessroyale/core";
import { KIT_OPENING } from "./boss-kit-lib.ts";
const bad: any = { move: "" };
const e = (fen: string, m: string) => (m === bad.move ? 0.08 : 0.55 - 0.001 * legalMoves(fen).indexOf(m));
const r = (fen: string, ms: readonly string[]) => ms.map((move) => ({ move, expected: e(fen, move), reply: undefined })).sort((a, b) => b.expected - a.expected);
bad.eng = { topMoves: async (f: string, n: number) => r(f, legalMoves(f)).slice(0, n), topMovesAt: async (f: string, n: number, _x: any, o: any) => r(f, o ?? legalMoves(f)).slice(0, n), scoreMoves: async (f: string, ms: any) => r(f, [...new Set(ms)] as string[]), playAtElo: async (f: string) => legalMoves(f).find((m) => /^[a-h]7/.test(m)) ?? legalMoves(f)[0] };
const mk = (ids: string[]) => new MatchRunner({ settings: { ...DEFAULT_SETTINGS, ...RAID_SETTINGS, raidOpening: true, bossFixedElo: 2000, lastStandFromMove: 0, towerFloor: 4, bossId: ids[0], bossIds: ids, bossAvoid: "", bossNoStrikes: true } as any, rng: mulberry32(5), engines: [bad.eng], library: [KIT_OPENING], raidSide: "w", entrants: [{ id: "h0", name: "H", isBot: false }] } as any);
it.each([[["gingerbread", "hollow"]], [["gingerbread", "clown"]], [["moo", "sawyer"]]])("a floor of two, only the boss not in focus has altered the board: he sits out %j", async (ids) => {
  const r: any = mk(ids); let hit = 0;
  for (let i = 0; i < 14 && !hit; i++) {
    r.deal(); bad.move = "";
    const fen = r.boards.get(0).fen, side = r.sideBosses(), focus = r.state.boss;
    const open: string[] = r.crowdAllowed() ?? legalMoves(fen);
    const alt = !boardAltered(focus, fen) && side.some((b: any) => b.id !== focus.id && boardAltered(b, fen));
    if (alt) { bad.move = open.at(-1)!; const x = await r.score(new Map([["h0", { move: bad.move, thinkMs: 1000 }]])); hit++; expect(x.boards[0].lastStand).toBeUndefined(); expect(r.boss.lastStand).toBeUndefined(); break; }
    await r.score(new Map([["h0", { move: open.find((m) => /^[a-h]2/.test(m)) ?? open[0], thinkMs: 1000 }]]));
    while (r.bossToMove()) { if (r.nextStep("hisTurn")) await r.playStep([bad.eng], "hisTurn"); else await r.playBoss(); }
    while (r.nextStep()) await r.playStep([bad.eng]);
  }
  expect(hit).toBe(1);
});
```
