import { describe, expect, it } from "vitest";
import { BATTLE_TOWER, BOSS_ROSTER, towerPool } from "@chessroyale/core";
import { gameEnd, type MatchRunner } from "@chessroyale/chess";
import { KIT_OPENING, hash, runBattle, type KitBattle } from "../../chess/test/boss-kit-lib.ts";
import { bossUi, casterOf, crowdView, evalFenOf, joltOf, momentsOf, ownKind, shownBoardOf } from "../src/components/BossPowers.tsx";
import { partsOf, sideOf } from "../src/boss-side.ts";
import type { BossView } from "../src/game.ts";
import type { Moment } from "../src/components/PowerParts.tsx";

/**
 * Every Battle Tower boss's powers on a shared floor play as in his own fight (Eric, Dec 10: "every boss ult needs to work in the battle
 * tower ... and all steps of it work like they do in normal boss games regardless of what stuff is on the board"; Alfil's Mammoth Slam
 * played nothing beside Big Boy). Each tower boss's ultimate battle (the kit's test switch), on a floor of two beside Big Boy (whose tower
 * adds an event every turn) and on a floor of three with a Dice Block rolled every turn it may be: at every step, what the screens work
 * out from the view for each boss's own events is what they work out for him alone, with only his events: which moments play and which
 * play on a screen of their own, who casts each, the board each shows through its moment, the board's jolt.
 * Why the kit missed the Slam: it checks the rules (boss-kit-side.test.ts: positions, marks, steps) on every pair, never what the screens
 * make of a side's view; the tower's e2e floors used bosses whose powers never play on a screen of their own.
 */

const UNTIL = 1_000_000;
const SAMPLES = [0, 0.2, 0.4, 0.6, 0.8, 0.999];

/** One boss as his own fight's screens would see him: his own part of the view, only his events, no side (the tower's items kept). */
function alone(view: BossView, part: BossView): BossView {
  const own = (part.powers?.events ?? []).filter((e) => e.boss === part.id);
  return { ...view, ...part, side: undefined, board: view.board, powers: part.powers && { ...part.powers, events: own } } as BossView;
}

/** Why the eval bar can't read the position it's given with this board (it asks the rules, and throwing took the screen down: Dec 23), or null. */
function unread(shown: Parameters<typeof evalFenOf>[0], game: string): string | null {
  try {
    gameEnd(evalFenOf(shown, game), []);
    return null;
  } catch (e) {
    return `${(e as Error).message} (${evalFenOf(shown, game)})`;
  }
}

/**
 * What a screen does with boss `who`'s moment `m` of `list`, `d` ms into it: his own board's answer (BossUi.shownBoard, on the game's
 * position), the board the screen shows, the jolt, the caster.
 */
function screenAt(view: BossView, who: BossView, list: readonly Moment[], m: Moment, d: number) {
  const orientation = crowdView(view, view.crowdSide).orientation;
  const now = m.at + d;
  const fen = view.board.fen;
  const s = shownBoardOf(view, list, now, fen, orientation);
  const mine = bossUi(who)?.shownBoard?.({ boss: who, moments: list, now, fen, orientation }) ?? null;
  // (His answer on the board so far, as the screens' fold asks him: what the board must show while his moment holds it.)
  const asked = bossUi(who)?.shownBoard?.({ boss: who, moments: list, now, fen: s.fen, orientation }) ?? null;
  return { mine: mine && JSON.stringify(mine), held: asked && !asked.under ? asked.fen : null, shown: s.top?.fen ?? s.fen, unread: unread(s, fen), jolt: joltOf(view, list, m, now), caster: casterOf(view, m).id };
}

const plain = (m: Moment) => {
  const { at: _at, key: _key, boss: _boss, ...rest } = m;
  return JSON.stringify(rest);
};

/** Every difference between the side's screens and each boss's own, at this step. */
function differences(view: BossView, where: string): string[] {
  if (!sideOf(view)) return [];
  const out: string[] = [];
  const side = momentsOf(view, UNTIL);
  const parts = partsOf(view).map((p) => ({ p, lone: alone(view, p) })).map((x) => ({ ...x, list: momentsOf(x.lone, UNTIL) }));
  // (A screen of its own: the last thing that happened is one boss's step at the start of his turn, which plays alone, as in his fight.)
  const owns = parts.filter((x) => x.list.length && x.list.every((m) => ownKind(m.kind)));
  const want = owns.length ? owns.map((x) => x.list.map((m) => ({ ...m, boss: x.p.id }))) : [parts.flatMap((x) => x.list.map((m) => ({ ...m, boss: x.p.id })))];
  const sig = (l: readonly Moment[]) => l.map((m) => `${m.boss}:${m.kind}`).sort().join(", ");
  if (!want.some((w) => sig(w) === sig(side))) out.push(`${where}: the side plays [${sig(side)}], each boss alone [${want.map(sig).join(" | ")}]`);
  for (const m of side) {
    const x = parts.find((y) => y.p.id === m.boss);
    const lm = x?.list.find((y) => y.kind === m.kind && plain(y) === plain(m));
    if (!x || !lm) {
      if (x?.list.some((y) => y.kind === m.kind)) out.push(`${where}: ${m.boss}'s ${m.kind} differs from his own (${plain(m)} vs ${x.list.filter((y) => y.kind === m.kind).map(plain).join(" | ")})`);
      continue;
    }
    for (const f of SAMPLES) {
      const d = Math.floor(f * m.ms);
      const a = screenAt(view, x.p, side, m, d);
      const b = screenAt(x.lone, x.lone, x.list, lm, d);
      if (a.caster !== m.boss) out.push(`${where}: ${m.boss}'s ${m.kind} is cast by ${a.caster}`);
      if (a.mine !== b.mine) out.push(`${where}: ${m.boss}'s ${m.kind} at ${d} ms: his board ${a.mine}, alone ${b.mine}`);
      if (a.held !== null && a.shown !== a.held) out.push(`${where}: ${m.boss}'s ${m.kind} at ${d} ms holds ${a.held}, the screen shows ${a.shown}`);
      for (const [who, u] of [["the floor", a.unread], ["alone", b.unread]]) if (u) out.push(`${where}: ${m.boss}'s ${m.kind} at ${d} ms, ${who}: the eval bar can't read its position: ${u}`);
      if (a.jolt !== b.jolt) out.push(`${where}: ${m.boss}'s ${m.kind} at ${d} ms jolts ${a.jolt}, alone ${b.jolt}`);
      if (out.length > 12) return out;
    }
  }
  return out;
}

/** The bosses a tower floor can meet: every one dealt from its pool (an admin's climb too). */
const POOL = towerPool(undefined, BOSS_ROSTER, { unfinished: true, admin: true });
const ultOf = (id: string) => BOSS_ROSTER.find((d) => d.id === id)?.powers?.ultimate ?? "";
const apart = (ids: readonly string[]) => BATTLE_TOWER.apart.some(([a, b]) => ids.includes(a) && ids.includes(b));
/** A partner who adds something to the board every turn (Big Boy's tower), and a third (Ginger's freeze), each kept off his own floor. */
const partner = (id: string) => ["bigboy", "alfil", "gingerbread", "moo"].find((p) => p !== id && !apart([id, p]))!;
const third = (ids: readonly string[]) => ["gingerbread", "moo", "clown", "tiger"].find((p) => !ids.includes(p) && !apart([...ids, p]))!;

/** Each boss's floors: beside his partner either way round, and of three with a Dice Block rolled whenever it may be (its test switch). */
function floors(id: string): KitBattle[] {
  const seed = 1 + Math.floor(hash(`screens:${id}`) * 1000);
  const two = [id, partner(id)];
  const three = [partner(id), id, third(two)];
  const base = { test: ultOf(id), triggerFrom: 1, strikes: [] as number[], maxMoves: 16, opening: KIT_OPENING };
  const dice = (s: number) => ({
    patch: { towerFloor: 4, towerItems: [{ item: "dice-block", holder: "you", seed: s }], towerUnlimitedTest: true },
    crowdTurn: (r: MatchRunner) => void (!r.diceRefusal("you") && r.rollDice("you")),
  });
  return [
    { ...base, boss: id, bosses: two, seed, side: "w", patch: { towerFloor: 3 } },
    { ...base, boss: two[1]!, bosses: [two[1]!, id], seed: seed + 1, side: "b", patch: { towerFloor: 3 } },
    { ...base, boss: three[0]!, bosses: three, seed: seed + 2, side: "w", ...dice(seed) },
  ];
}

describe("every tower boss's powers on a shared floor play as in his own fight (Eric, Dec 10)", () => {
  for (const id of POOL) {
    it(`${id}: on floors of two and three, every step's moments, caster, board and jolt as his own`, async () => {
      const failures: string[] = [];
      const kinds = new Set<string>();
      for (const k of floors(id)) {
        const run = await runBattle(k, null, (r, _fen, who) => {
          const view = JSON.parse(JSON.stringify(r.bossView())) as BossView;
          for (const e of view.powers?.events ?? []) if (e.boss === id) kinds.add(e.kind);
          if (failures.length < 12) failures.push(...differences(view, `${k.bosses!.join(" + ")} (seed ${k.seed}) before ${who === "crowd" ? "the crowd's" : `${view.id}'s`} move, crowd move ${view.crowdMoves}`));
        });
        failures.push(...run.failures.slice(0, 3));
      }
      // (The battles did what they're for: his powers came on the floors.)
      console.log(`KINDS ${id}: ${[...kinds].sort().join(" ")}`);
      expect([...kinds].length, `${id}: none of his powers came on a shared floor`).toBeGreaterThan(0);
      expect(failures).toEqual([]);
    }, 240_000);
  }
});
